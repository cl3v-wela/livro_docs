'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  ReactNode,
} from 'react';
import { ApiError } from './errors';

// Types
interface ResourceOptions {
  method: string;
  params?: Record<string, any>;
  auto?: boolean;
  transform?: (data: any) => any;
  onSuccess?: (data: any) => void;
  onError?: (error: Error) => void;
}

interface Resource<T = any> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  fetch: (params?: Record<string, any>) => Promise<T>;
  reload: () => Promise<T>;
  submit: (params?: Record<string, any>) => Promise<T>;
  reset: () => void;
}

interface ListResourceOptions {
  doctype: string;
  fields?: string[];
  filters?: Record<string, any>;
  orderBy?: string;
  limit?: number;
  start?: number;
  auto?: boolean;
}

interface DocResourceOptions {
  doctype: string;
  name?: string;
  auto?: boolean;
}

const FRAPPE_URL = '';
const API = 'livro_docs.api';

let _authToken: string | null = null;
let _csrfToken: string | null = null;

function setAuthToken(token: string | null) {
  _authToken = token;
}

export function getAuthToken(): string | null {
  return _authToken;
}

function getHeaders(includeBody = true): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (includeBody) {
    headers['Content-Type'] = 'application/json';
  }
  if (_authToken) {
    headers['Authorization'] = `token ${_authToken}`;
  }
  if (_csrfToken) {
    headers['X-Frappe-CSRF-Token'] = _csrfToken;
  }
  return headers;
}

let _csrfPromise: Promise<void> | null = null;

async function ensureCsrfToken(): Promise<void> {
  if (_csrfToken || _authToken) return;
  if (_csrfPromise) return _csrfPromise;
  _csrfPromise = (async () => {
    try {
      const res = await fetch(`${FRAPPE_URL}/api/method/${API}.get_csrf_token`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        credentials: 'include',
      });
      if (res.ok) {
        const json = await res.json();
        _csrfToken = json.message ?? null;
      }
    } catch {
      /* guest CSRF optional */
    }
  })();
  await _csrfPromise;
  _csrfPromise = null;
}

export { ApiError } from './errors';

function parseErrorResponse(body: string, status: number): ApiError {
  try {
    const json = JSON.parse(body);
    const message = extractServerMessage(json) || defaultMessageForStatus(status);
    const excType = typeof json.exc_type === 'string' ? json.exc_type : undefined;
    return new ApiError(message, status, excType);
  } catch {
    return new ApiError(defaultMessageForStatus(status), status);
  }
}

function defaultMessageForStatus(status: number): string {
  if (status >= 500) return 'Server unavailable. Please try again later.';
  if (status === 403) return 'You do not have permission to access this resource.';
  if (status === 401) return 'Session expired. Please log in again.';
  if (status === 404) return 'Not found';
  return `Request failed (${status})`;
}
function extractServerMessage(json: any): string | null {
  if (json._server_messages) {
    try {
      const arr = JSON.parse(json._server_messages);
      if (Array.isArray(arr) && arr.length > 0) {
        const first = typeof arr[0] === 'string' ? JSON.parse(arr[0]) : arr[0];
        if (first?.message) return first.message;
      }
    } catch {
      /* ignore */
    }
  }
  if (json.message) return json.message;
  return null;
}

export async function call<T = any>(
  method: string,
  params?: Record<string, any>,
  signal?: AbortSignal
): Promise<T> {
  const hasParams = params && Object.keys(params).length > 0;
  let response: Response;
  try {
    if (hasParams) {
      await ensureCsrfToken();
      response = await fetch(`${FRAPPE_URL}/api/method/${method}`, {
        method: 'POST',
        headers: getHeaders(true),
        credentials: 'include',
        body: JSON.stringify(params),
        signal,
      });
    } else {
      response = await fetch(`${FRAPPE_URL}/api/method/${method}`, {
        method: 'GET',
        headers: getHeaders(false),
        credentials: 'include',
        signal,
      });
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new Error('Server unavailable. Please try again later.');
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw parseErrorResponse(body, response.status);
  }

  const result = await response.json();
  return result.message;
}

export async function uploadFile(
  file: File,
  options: { doctype?: string; docname?: string; isPrivate?: boolean } = {}
): Promise<{ file_url: string; file_name: string; name: string }> {
  await ensureCsrfToken();
  const form = new FormData();
  form.append('file', file, file.name);
  form.append('is_private', options.isPrivate ? '1' : '0');
  if (options.doctype) form.append('doctype', options.doctype);
  if (options.docname) form.append('docname', options.docname);

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (_authToken) headers['Authorization'] = `token ${_authToken}`;
  if (_csrfToken) headers['X-Frappe-CSRF-Token'] = _csrfToken;

  const response = await fetch(`${FRAPPE_URL}/api/method/upload_file`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: form,
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    let message = `Upload failed (${response.status})`;
    try {
      message = extractServerMessage(JSON.parse(body)) || message;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }

  const result = await response.json();
  return result.message;
}

export function useResource<T = any>(options: ResourceOptions): Resource<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(
    async (overrideParams?: Record<string, any>): Promise<T> => {
      setLoading(true);
      setError(null);
      try {
        const result = await call<T>(options.method, { ...options.params, ...overrideParams });
        const transformed = options.transform ? options.transform(result) : result;
        setData(transformed);
        options.onSuccess?.(transformed);
        return transformed;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Unknown error');
        setError(error);
        options.onError?.(error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [options.method, JSON.stringify(options.params)]
  );

  useEffect(() => {
    if (options.auto) fetchData();
  }, [options.auto, fetchData]);

  return {
    data,
    loading,
    error,
    fetch: fetchData,
    reload: () => fetchData(),
    submit: fetchData,
    reset: () => {
      setData(null);
      setError(null);
      setLoading(false);
    },
  };
}

export function useListResource<T = any>(options: ListResourceOptions) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [start, setStart] = useState(options.start || 0);
  const [hasNextPage, setHasNextPage] = useState(true);
  const limit = options.limit || 20;

  const fetchList = useCallback(
    async (reset = true): Promise<T[]> => {
      setLoading(true);
      setError(null);
      try {
        const result = await call<T[]>('frappe.client.get_list', {
          doctype: options.doctype,
          fields: options.fields || ['*'],
          filters: options.filters,
          order_by: options.orderBy,
          limit_page_length: limit,
          limit_start: reset ? 0 : start,
        });
        if (reset) {
          setData(result);
          setStart(limit);
        } else {
          setData((prev) => [...prev, ...result]);
          setStart((prev) => prev + limit);
        }
        setHasNextPage(result.length === limit);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Unknown error');
        setError(error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [options.doctype, JSON.stringify(options.filters), options.orderBy, limit, start]
  );

  useEffect(() => {
    if (options.auto) fetchList();
  }, [options.auto]);

  const insert = async (doc: Partial<T>): Promise<T> => {
    const result = await call<T>('frappe.client.insert', { doc: { doctype: options.doctype, ...doc } });
    await fetchList();
    return result;
  };

  const deleteDoc = async (name: string): Promise<void> => {
    await call('frappe.client.delete', { doctype: options.doctype, name });
    await fetchList();
  };

  return {
    data,
    list: data,
    loading,
    error,
    hasNextPage,
    fetch: () => fetchList(true),
    reload: () => fetchList(true),
    loadMore: () => fetchList(false),
    insert,
    delete: deleteDoc,
  };
}

export function useDocResource<T = any>(options: DocResourceOptions) {
  const [doc, setDoc] = useState<T | null>(null);
  const [localChanges, setLocalChanges] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [docName, setDocName] = useState(options.name);

  const fetchDoc = useCallback(
    async (name?: string): Promise<T> => {
      const targetName = name || docName;
      if (!targetName) throw new Error('Document name is required');
      setLoading(true);
      setError(null);
      try {
        const result = await call<T>('frappe.client.get', { doctype: options.doctype, name: targetName });
        setDoc(result);
        setDocName(targetName);
        setLocalChanges({});
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Unknown error');
        setError(error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [options.doctype, docName]
  );

  useEffect(() => {
    if (options.auto && options.name) fetchDoc(options.name);
  }, [options.auto, options.name]);

  const setValue = (field: string, value: any) => {
    setLocalChanges((prev) => ({ ...prev, [field]: value }));
    setDoc((prev) => (prev ? { ...prev, [field]: value } as T : null));
  };

  const save = async (): Promise<T> => {
    if (!doc || !docName) throw new Error('No document to save');
    setLoading(true);
    try {
      const result = await call<T>('frappe.client.save', { doc: { ...doc, ...localChanges } });
      setDoc(result);
      setLocalChanges({});
      return result;
    } finally {
      setLoading(false);
    }
  };

  const deleteDoc = async (): Promise<void> => {
    if (!docName) throw new Error('No document to delete');
    await call('frappe.client.delete', { doctype: options.doctype, name: docName });
    setDoc(null);
    setDocName(undefined);
  };

  return { doc, loading, error, fetch: fetchDoc, reload: () => fetchDoc(), setValue, save, delete: deleteDoc };
}

interface FrappeContextType {
  call: typeof call;
  user: string | null;
  isLoggedIn: boolean;
  authLoading: boolean;
  serverUp: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const FrappeContext = createContext<FrappeContextType | null>(null);

export function FrappeProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [serverUp, setServerUp] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const result = await call<string>(`${API}.get_logged_user`);
      setUser(result && result !== 'Guest' ? result : null);
      setServerUp(true);
    } catch (err) {
      setUser(null);
      const msg = err instanceof Error ? err.message : '';
      setServerUp(!msg.includes('unavailable'));
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    let response: Response;
    try {
      response = await fetch(`${FRAPPE_URL}/api/method/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ usr: email, pwd: password }),
      });
    } catch {
      throw new Error('Server unavailable. Please try again later.');
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Login failed' }));
      throw new Error(error.message || 'Login failed');
    }

    _csrfToken = null;

    try {
      const keys = await call<{ api_key: string; api_secret: string }>(`${API}.get_auth_token`);
      if (keys?.api_key && keys?.api_secret) {
        setAuthToken(`${keys.api_key}:${keys.api_secret}`);
      }
    } catch {
      /* token auth optional */
    }

    const result = await call<string>(`${API}.get_logged_user`);
    setUser(result && result !== 'Guest' ? result : null);
    setServerUp(true);
    setAuthLoading(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch(`${FRAPPE_URL}/api/method/logout`, {
        method: 'POST',
        headers: getHeaders(),
        credentials: 'include',
      });
    } catch {
      /* offline */
    }
    setAuthToken(null);
    _csrfToken = null;
    setUser(null);
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const isLoggedIn = !!user && user !== 'Guest';

  const value = useMemo<FrappeContextType>(
    () => ({
      call,
      user,
      isLoggedIn,
      authLoading,
      serverUp,
      login,
      logout,
      refreshUser,
    }),
    [user, isLoggedIn, authLoading, serverUp, login, logout, refreshUser]
  );

  return <FrappeContext.Provider value={value}>{children}</FrappeContext.Provider>;
}

export function useFrappe() {
  const context = useContext(FrappeContext);
  if (!context) throw new Error('useFrappe must be used within a FrappeProvider');
  return context;
}

export const createResource = useResource;
export const createListResource = useListResource;
export const createDocumentResource = useDocResource;
