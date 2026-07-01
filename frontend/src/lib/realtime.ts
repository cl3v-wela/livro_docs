'use client';

import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { qk } from './queries';
import { useFrappe } from './frappe';

/**
 * Realtime over Frappe's built-in socket.io server.
 *
 * - Live updates: we subscribe to the per-DocType rooms ("Livro Page",
 *   "Livro Page Comment") and invalidate the relevant TanStack Query caches.
 * - Presence: we use Frappe's built-in `doc_open`/`doc_close` handshake, which
 *   broadcasts a `doc_viewers` event listing everyone currently on a document.
 */

const PAGE_DT = 'Livro Page';
const COMMENT_DT = 'Livro Page Comment';

let socket: Socket | null = null;

interface SocketConfig {
  url: string;
  namespace: string;
}

function getSocketConfig(): SocketConfig | null {
  if (typeof window === 'undefined') return null;

  const explicitUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
  const host = window.location.hostname;
  const isDev = process.env.NODE_ENV === 'development';

  if (isDev) {
    const site = process.env.NEXT_PUBLIC_FRAPPE_SITE || 'livro-staging';
    return { url: explicitUrl || `http://${host}:9007`, namespace: site };
  }

  // In production the SPA is served from the Frappe site domain and socket.io
  // is reverse-proxied on the same origin; the namespace is the site name.
  return { url: explicitUrl || window.location.origin, namespace: host };
}

export function getSocket(): Socket | null {
  if (typeof window === 'undefined') return null;
  if (socket) return socket;

  const cfg = getSocketConfig();
  if (!cfg) return null;

  socket = io(`${cfg.url}/${cfg.namespace}`, {
    withCredentials: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    transports: ['websocket', 'polling'],
  });

  return socket;
}

interface PageEvent {
  page: string;
  space: string;
  parent_page?: string | null;
  title?: string;
  modified?: string;
  modified_by?: string;
}

interface CommentEvent {
  page: string;
  comment: string;
}

/**
 * Mounted once at the app shell. Keeps query caches fresh as other users edit.
 */
export function useLivroRealtime() {
  const qc = useQueryClient();

  useEffect(() => {
    const s = getSocket();
    if (!s) return;

    const subscribe = () => {
      s.emit('doctype_subscribe', PAGE_DT);
      s.emit('doctype_subscribe', COMMENT_DT);
    };

    const onPageUpdate = (msg: PageEvent) => {
      qc.invalidateQueries({ queryKey: qk.pageTree(msg.space) });
      qc.invalidateQueries({ queryKey: qk.page(msg.page) });
      qc.invalidateQueries({ queryKey: qk.breadcrumbs(msg.page) });
    };
    const onPageDelete = (msg: PageEvent) => {
      qc.invalidateQueries({ queryKey: qk.pageTree(msg.space) });
      qc.invalidateQueries({ queryKey: qk.spaces });
    };
    const onCommentUpdate = (msg: CommentEvent) => {
      qc.invalidateQueries({ queryKey: qk.comments(msg.page) });
    };
    const onNotification = () => {
      qc.invalidateQueries({ queryKey: qk.notifications });
      qc.invalidateQueries({ queryKey: qk.unreadCount });
    };

    if (s.connected) subscribe();
    s.on('connect', subscribe);
    s.on('livro_page_update', onPageUpdate);
    s.on('livro_page_delete', onPageDelete);
    s.on('livro_comment_update', onCommentUpdate);
    s.on('livro_notification', onNotification);

    return () => {
      s.off('connect', subscribe);
      s.off('livro_page_update', onPageUpdate);
      s.off('livro_page_delete', onPageDelete);
      s.off('livro_comment_update', onCommentUpdate);
      s.off('livro_notification', onNotification);
      s.emit('doctype_unsubscribe', PAGE_DT);
      s.emit('doctype_unsubscribe', COMMENT_DT);
    };
  }, [qc]);
}

interface DocViewersEvent {
  doctype: string;
  docname: string;
  users: string[];
}

/**
 * Returns the list of OTHER users currently viewing the given page.
 */
export function usePresence(pageName: string | null): string[] {
  const { user } = useFrappe();
  const [viewers, setViewers] = useState<string[]>([]);

  useEffect(() => {
    if (!pageName) {
      setViewers([]);
      return;
    }
    const s = getSocket();
    if (!s) return;

    const open = () => s.emit('doc_open', PAGE_DT, pageName);

    const onViewers = (data: DocViewersEvent) => {
      if (data?.doctype === PAGE_DT && data?.docname === pageName) {
        setViewers(data.users || []);
      }
    };

    if (s.connected) open();
    s.on('connect', open);
    s.on('doc_viewers', onViewers);

    return () => {
      s.off('connect', open);
      s.off('doc_viewers', onViewers);
      s.emit('doc_close', PAGE_DT, pageName);
      setViewers([]);
    };
  }, [pageName]);

  return viewers.filter((u) => u && u !== user);
}
