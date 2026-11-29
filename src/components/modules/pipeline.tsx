import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api, get, post, USE_MOCK_API } from "@/services/api/client";
import { useDistrict } from "@/lib/district";

export function PipelineControls() {
  const qc = useQueryClient();
  const { districtId } = useDistrict();
  const [job, setJob] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState(""),
    [source, setSource] = useState(""),
    [url, setUrl] = useState(""),
    [date, setDate] = useState("");
  const start = useMutation({
    mutationFn: (mode: "district" | "retry" | "all") => post<{ id: string }>(mode === "all" ? "/pipeline/all" : mode === "retry" ? "/pipeline/retry" : "/pipeline"),
    onSuccess: (r) => {
      setJob(r.id);
      toast.success("News pipeline started");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const status = useQuery({
    queryKey: ["pipeline", districtId, job],
    queryFn: () => get<{ status: string; message?: string; districts?: { district: string; collectionStatus?: string; processed?: number; pending?: number }[] }>(job ? `/pipeline/${job}` : "/pipeline/latest"),
    enabled: !USE_MOCK_API,
    refetchInterval: (q) =>
      ["completed", "failed", "partial", "idle"].includes(q.state.data?.status ?? "") ? (job ? false : 15000) : 3000,
  });
  const upload = useMutation({
    mutationFn: async () => {
      const data = new FormData();
      if (file) data.set("file", file);
      data.set("title", title);
      data.set("source", source);
      data.set("sourceUrl", url);
      data.set("publishedAt", new Date(date).toISOString());
      data.set("authorised", "true");
      return (
        await api.post<{ status?: string; message?: string; pipeline?: { id: string } }>("/news/import", data, {
          headers: { "Content-Type": "multipart/form-data" },
          timeout: 60000,
        })
      ).data;
    },
    onSuccess: (r) => {
      if (r.pipeline) setJob(r.pipeline.id);
      setOpen(false);
      toast.success(r.message ?? "Article imported and queued for processing");
      setFile(null);
      void qc.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (USE_MOCK_API) return null;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={
            start.isPending ||
            ["queued", "running"].includes(status.data?.status ?? "")
          }
          onClick={() => start.mutate("district")}
        >
          Collect & analyse
        </Button>
        <Button size="sm" variant="outline" disabled={start.isPending || ["queued", "running"].includes(status.data?.status ?? "")}
          onClick={() => start.mutate("all")}>
          Collect all districts
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={start.isPending}
          onClick={() => start.mutate("retry")}
        >
          Retry failed
        </Button>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          Import article
        </Button>
        {status.data && status.data.status !== "idle" && (
          <Button size="sm" variant="ghost" onClick={() => void qc.invalidateQueries()}>
            {status.data?.status ?? "queued"} · Refresh data
          </Button>
        )}
      </div>
      {status.data?.districts && <p className="text-sm text-muted-foreground" role="status">
        {status.data.districts.some(d=>d.collectionStatus === "not_requested") ? `Districts in analysis: ${status.data.districts.length}` : `Districts collected: ${status.data.districts.filter(d=>d.collectionStatus === "completed").length} / 38`}
        {" · "}Articles analysed: {status.data.districts.reduce((sum, d) => sum + (d.processed ?? 0), 0)}
      </p>}
      {status.data?.message && <p className="text-sm text-muted-foreground">{status.data.message}</p>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import authorised newspaper content</DialogTitle>
            <DialogDescription>
              Paste a public article URL to read its main content. Optionally upload a file instead.
              Only import content you have permission to process.
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              upload.mutate();
            }}
          >
            {upload.error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{upload.error.message}</p>}
            <Label>
              Title
              <Input
                required
                maxLength={500}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Label>
            <Label>
              Newspaper / source
              <Input
                required
                maxLength={255}
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </Label>
            <Label>
              Original source URL
              <Input required type="url" value={url} onChange={(e) => setUrl(e.target.value)} />
            </Label>
            <Label>
              Publication date
              <Input
                required
                type="datetime-local"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Label>
            <Label htmlFor="article-file">Article file (optional)</Label>
            <Input
              id="article-file"
              type="file"
              aria-label="Article file"
              accept=".txt,.csv,.xlsx,.pdf,.png,.jpg,.jpeg"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <p className="text-xs text-muted-foreground">
              No file: read the URL. With a file: use its content and keep the URL as the source link.
              Text, CSV, XLSX and text PDFs are supported; images need server OCR.
            </p>
            <p className="text-xs text-muted-foreground">
              By importing, you confirm this content is authorised for processing. Maximum 10MB;
              publication within 30 days.
            </p>
            <Button disabled={upload.isPending}>{upload.isPending ? "Reading article…" : "Import & process"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
