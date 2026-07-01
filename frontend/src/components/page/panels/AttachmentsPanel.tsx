"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Paperclip, Upload, Trash2, Download, FileIcon } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { SkeletonAttachmentRow } from "@/components/common/skeletons";
import { UserAvatar } from "@/components/common/UserAvatar";
import { ConfirmDeleteDialog } from "@/components/common/ConfirmDeleteDialog";
import { useAttachments, useDeleteAttachment, qk } from "@/lib/queries";
import { uploadFile } from "@/lib/frappe";
import { formatBytes, timeAgo } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

export function AttachmentsPanel({
  pageId,
  canEdit = false,
  open,
  onOpenChange,
}: {
  pageId: string;
  canEdit?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: files, isLoading } = useAttachments(pageId, open);
  const deleteAttachment = useDeleteAttachment(pageId);
  const qc = useQueryClient();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingFile, setDeletingFile] = useState<{
    name: string;
    file_name: string;
  } | null>(null);

  const handleDelete = async () => {
    if (!deletingFile) return;
    try {
      await deleteAttachment.mutateAsync(deletingFile.name);
      toast({ title: "Attachment deleted" });
      setDeletingFile(null);
    } catch (err) {
      toast({
        title: "Could not delete attachment",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(fileList)) {
        await uploadFile(file, {
          doctype: "Livro Page",
          docname: pageId,
          isPrivate: true,
        });
      }
      qc.invalidateQueries({ queryKey: qk.attachments(pageId) });
      toast({
        title: "Uploaded",
        description: `${fileList.length} file(s) attached`,
      });
    } catch (err) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Paperclip className="h-5 w-5" /> Attachments
          </SheetTitle>
          <SheetDescription>Files attached to this page.</SheetDescription>
        </SheetHeader>

        {canEdit && (
          <div className="p-4">
            <input
              ref={inputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => handleUpload(e.target.files)}
            />
            <Button
              className="w-full"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            >
              <Upload className="mr-1 h-4 w-4" />{" "}
              {uploading ? "Uploading..." : "Upload files"}
            </Button>
          </div>
        )}

        <ScrollArea className="flex-1">
          <div className="space-y-2 px-4 pb-4">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => <SkeletonAttachmentRow key={i} />)
            ) : (files ?? []).length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No attachments yet.
              </p>
            ) : (
              files!.map((f) => (
                <div
                  key={f.name}
                  className="group flex items-center gap-3 rounded-lg border p-2"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-muted">
                    <FileIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {f.file_name}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <UserAvatar user={f.owner_info} className="h-4 w-4" />
                      {formatBytes(f.file_size)} · {timeAgo(f.creation)}
                    </p>
                  </div>
                  <a
                    href={f.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-accent"
                    title="Download"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                  {canEdit && (
                    <button
                      onClick={() =>
                        setDeletingFile({ name: f.name, file_name: f.file_name })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-destructive"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </ScrollArea>
        </SheetContent>
      </Sheet>

      <ConfirmDeleteDialog
        open={!!deletingFile}
        onOpenChange={(open) => !open && setDeletingFile(null)}
        title="Delete attachment"
        description={
          <>
            Delete &quot;{deletingFile?.file_name}&quot;? This cannot be undone.
          </>
        }
        onConfirm={handleDelete}
        pending={deleteAttachment.isPending}
      />
    </>
  );
}
