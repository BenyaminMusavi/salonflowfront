"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import guidesService, { type GuideDraft, type GuideRevision } from "@/services/domains/seo/seoGuides.service";

const listKey = ["admin-seo-guides"];
const control = "w-full rounded-xl border border-input-border bg-input px-3 py-2";
const action = "rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60";
const emptyGuide: GuideDraft = { title: "", description: "", body: "", category: "", author: "", indexable: false };
const stateLabel = { 1: "پیش‌نویس", 2: "منتشرشده", 3: "خارج از انتشار" };

function GuideEditor({ slug, revisions }: { slug: string; revisions: GuideRevision[] }) {
  const queryClient = useQueryClient();
  const latest = revisions[0];
  const [expectedRevision, setExpectedRevision] = useState(latest?.revision ?? 0);
  const [revision, setRevision] = useState<GuideRevision | undefined>(latest);
  const [draft, setDraft] = useState<GuideDraft>(() => latest ? {
    title: latest.title, description: latest.description, body: latest.body,
    author: latest.author, category: latest.category, indexable: latest.indexable,
  } : emptyGuide);
  const [preview, setPreview] = useState(false);
  const [confirmation, setConfirmation] = useState<"publish" | "unpublish" | null>(null);
  const [message, setMessage] = useState("");
  const historyKey = [...listKey, slug];
  const refresh = async (record: GuideRevision) => {
    setExpectedRevision(record.revision);
    setRevision(record);
    setConfirmation(null);
    queryClient.setQueryData<GuideRevision[]>(historyKey, (previous) => [record, ...(previous ?? []).filter((item) => item.revision !== record.revision)]);
    await queryClient.invalidateQueries({ queryKey: listKey });
  };
  const save = useMutation({
    mutationFn: () => guidesService.saveDraft(slug, draft, expectedRevision),
    onSuccess: async (record) => {
      await refresh(record);
      setMessage("پیش‌نویس ذخیره شد.");
    },
  });
  const publication = useMutation({
    mutationFn: (change: { source: number; publish: boolean }) => guidesService.publish(slug, expectedRevision, change.source, change.publish),
    onSuccess: async (record) => {
      await refresh(record);
      setMessage(record.state === 2 ? "نسخه منتشر شد." : "راهنما از انتشار خارج شد.");
    },
  });
  const busy = save.isPending || publication.isPending;
  const error = save.error ?? publication.error;
  const wasChanged = (latest?.revision ?? 0) > expectedRevision;
  const publishable = revision && revision.state !== 3;
  const publicRevision = revisions.find((item) => item.state !== 1);
  const saveDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    save.mutate();
  };

  return (
    <div className="space-y-5">
      <p dir="ltr" className="text-sm text-foreground-muted">/guides/{slug}</p>
      <form onSubmit={saveDraft} className="grid gap-3">
        <label>عنوان<input className={control} required maxLength={120} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
        <label>توضیح سئو<textarea className={control} required minLength={30} maxLength={180} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
        <label>متن راهنما<textarea className={control} required minLength={300} maxLength={20000} rows={12} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></label>
        <label>نام عمومی نویسنده<input className={control} required maxLength={100} value={draft.author} onChange={(e) => setDraft({ ...draft, author: e.target.value })} /></label>
        <label>دسته‌بندی<input className={control} required maxLength={80} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} /></label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={draft.indexable} onChange={(e) => setDraft({ ...draft, indexable: e.target.checked })} />
          اجازهٔ نمایش در موتور جستجو پس از انتشار
        </label>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className={action} disabled={busy || wasChanged}>ذخیرهٔ پیش‌نویس</button>
          <button type="button" className="text-sm font-bold text-primary" onClick={() => setPreview(!preview)}>پیش‌نمایش متن فرم</button>
        </div>
      </form>
      {preview && <section className="space-y-2 rounded-xl border border-input-border p-4">
        <h2 className="font-bold">{draft.title || "عنوان راهنما"}</h2>
        <p className="text-sm text-foreground-muted">{draft.description}</p>
        <p className="whitespace-pre-line">{draft.body}</p>
      </section>}
      {revisions.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-bold">تاریخچه و انتشار</h2>
          <label>نسخهٔ انتخاب‌شده
            <select className={control} value={revision?.revision ?? ""} onChange={(e) => {
              setRevision(revisions.find((item) => item.revision === Number(e.target.value)));
              setConfirmation(null);
            }}>
              {revisions.map((item) => <option key={item.revision} value={item.revision}>نسخه {item.revision} · {stateLabel[item.state]}</option>)}
            </select>
          </label>
          {revision && <p className="text-sm text-foreground-muted">{revision.title} · {revision.indexable ? "قابل ایندکس پس از انتشار" : "خارج از ایندکس"}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" className={action} disabled={busy || !publishable || wasChanged} onClick={() => setConfirmation("publish")}>انتشار نسخهٔ انتخاب‌شده</button>
            {publicRevision?.state === 2 && (
              <button type="button" className="text-sm font-bold text-error" disabled={busy || wasChanged} onClick={() => setConfirmation("unpublish")}>خارج‌کردن از انتشار</button>
            )}
          </div>
          {confirmation && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-input-border p-3">
              <span>{confirmation === "publish" ? `نسخهٔ ذخیره‌شدهٔ ${revision?.revision} منتشر شود؟` : "دسترسی عمومی به راهنما برداشته شود؟"}</span>
              <button type="button" className={action} disabled={busy || wasChanged} onClick={() => {
                const source = confirmation === "publish" ? revision : publicRevision;
                if (source) publication.mutate({ source: source.revision, publish: confirmation === "publish" });
              }}>تأیید</button>
              <button type="button" onClick={() => setConfirmation(null)}>انصراف</button>
            </div>
          )}
        </section>
      )}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert" className="text-error">ذخیره یا انتشار انجام نشد. داده‌ها و نسخهٔ فعلی را بررسی کنید.</p>}
      {wasChanged && <p role="alert" className="text-error">راهنما در جای دیگری تغییر کرده است. پیش از ادامه، آن را دوباره باز کنید.</p>}
    </div>
  );
}

export default function SeoGuidesView() {
  const [draftSlug, setDraftSlug] = useState("");
  const [slug, setSlug] = useState("");
  const [editorVersion, setEditorVersion] = useState(0);
  const list = useQuery({ queryKey: listKey, queryFn: () => guidesService.list() });
  const history = useQuery({ queryKey: [...listKey, slug], queryFn: () => guidesService.history(slug), enabled: Boolean(slug) });
  return (
    <section className="space-y-6">
      <h1 className="text-xl font-bold">محتوا و سئوی راهنماها</h1>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); setSlug(draftSlug); }}>
        <label className="flex-1">نشانی راهنما
          <input dir="ltr" className={control} required minLength={3} maxLength={64} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={draftSlug} onChange={(e) => setDraftSlug(e.target.value)} />
        </label>
        <button type="submit" className={action}>باز کردن راهنما</button>
      </form>
      {list.isError && <p role="alert" className="text-error">فهرست راهنماها در دسترس نیست.</p>}
      {list.data && <ul className="flex flex-wrap gap-3">
        {list.data.map((guide) => (
          <li key={guide.slug}><button type="button" className="text-sm font-bold text-primary" onClick={() => { setDraftSlug(guide.slug); setSlug(guide.slug); }}>{guide.title}</button></li>
        ))}
      </ul>}
      {slug && history.isPending && <p>در حال دریافت راهنما…</p>}
      {history.isError && <p role="alert" className="text-error">تاریخچهٔ راهنما در دسترس نیست.</p>}
      {slug && history.data && <>
        <button type="button" className="text-sm font-bold text-primary" onClick={async () => {
          const result = await history.refetch();
          if (result.isSuccess) setEditorVersion((version) => version + 1);
        }}>بازخوانی آخرین نسخه</button>
        <GuideEditor key={`${slug}:${editorVersion}`} slug={slug} revisions={history.data} />
      </>}
    </section>
  );
}
