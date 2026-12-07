import { useEffect, useState } from "react";
import { AttachmentManager } from "@/modules/attachments";
import { toMessage } from "@/shared/api/errors";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import { Input } from "@/shared/ui/Input";
import { Textarea } from "@/shared/ui/Textarea";
import {
  getWorkOrderResult,
  saveWorkOrderResult,
  type WorkOrderResult,
} from "./workOrder.api";

export function WorkOrderResultModal({
  workOrderId,
  canUpdate,
  onClose,
}: {
  workOrderId: string;
  canUpdate: boolean;
  onClose: () => void;
}) {
  const [result, setResult] = useState<WorkOrderResult | null>(null);
  const [content, setContent] = useState("");
  const [attachmentId, setAttachmentId] = useState<string | null>(null);
  const [cost, setCost] = useState(0);
  const [labor, setLabor] = useState(0);
  const [closeYn, setCloseYn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getWorkOrderResult(workOrderId)
      .then((row) => {
        setResult(row);
        setContent(row?.content ?? "");
        setAttachmentId(row?.attachmentId ?? null);
        setCost(row?.cost ?? 0);
        setLabor(row?.labor ?? 0);
        setCloseYn(row?.closeYn ?? false);
      })
      .catch((e) => setError(toMessage(e)))
      .finally(() => setLoading(false));
  }, [workOrderId]);
  const viewOnly = !canUpdate || Boolean(result?.closeYn);
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const row = await saveWorkOrderResult(workOrderId, {
        content,
        attachmentId,
        cost,
        labor,
        closeYn,
      });
      setResult(row);
      onClose();
    } catch (e) {
      setError(toMessage(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="작업오더 실적"
    >
      <div className="w-full max-w-2xl space-y-4 rounded-lg bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">
            작업오더 실적{" "}
            {result?.closeYn ? "(조회)" : result ? "(수정)" : "(입력)"}
          </h2>
          <Button type="button" variant="secondary" onClick={onClose}>
            닫기
          </Button>
        </div>
        {loading && <p className="text-xs text-slate-500">불러오는 중…</p>}
        {error && (
          <div role="alert" className="text-xs text-red-700">
            {error}
          </div>
        )}
        {!loading && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="외부비용">
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={cost}
                  disabled={viewOnly || saving}
                  onChange={(e) => setCost(Number(e.target.value))}
                />
              </Field>
              <Field label="내부공수(M/H)">
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={labor}
                  disabled={viewOnly || saving}
                  onChange={(e) => setLabor(Number(e.target.value))}
                />
              </Field>
            </div>
            <Field label="실적 내용">
              <Textarea
                rows={8}
                value={content}
                disabled={viewOnly || saving}
                onChange={(e) => setContent(e.target.value)}
              />
            </Field>
            <AttachmentManager
              attachmentId={attachmentId}
              refModule="WRKORD"
              refId={workOrderId}
              disabled={viewOnly || saving}
              onBusyChange={() => undefined}
              onError={setError}
              onAttachmentIdChange={setAttachmentId}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={closeYn}
                disabled={viewOnly || saving}
                onChange={(e) => setCloseYn(e.target.checked)}
              />{" "}
              Close
            </label>
            {!viewOnly && (
              <div className="flex justify-end">
                <Button
                  type="button"
                  disabled={saving}
                  onClick={() => void save()}
                >
                  저장
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
