import type { Dispatch, SetStateAction } from "react";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import type { WorkOrderForm } from "./workOrderForm";

export function WorkOrderDetails({
  form,
  setForm,
  readOnly,
  disabled,
}: {
  form: WorkOrderForm;
  setForm: Dispatch<SetStateAction<WorkOrderForm>>;
  readOnly: boolean;
  disabled: boolean;
}) {
  const move = (index: number, direction: -1 | 1) =>
    setForm((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.items.length) return current;
      const items = [...current.items];
      [items[index], items[target]] = [items[target], items[index]];
      return { ...current, items };
    });
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">작업항목</h2>
        {!readOnly && (
          <Button
            type="button"
            variant="secondary"
            disabled={disabled}
            onClick={() =>
              setForm((current) => ({
                ...current,
                items: [
                  ...current.items,
                  { item: "", workMethod: "", cost: 0, labor: 0 },
                ],
              }))
            }
          >
            항목 추가
          </Button>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr>
              {[
                "순번",
                "항목",
                "작업방법",
                "외부비용",
                "내부공수(M/H)",
                "순서",
                "",
              ].map((label) => (
                <th key={label} className="bg-slate-50 p-2 text-left">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {form.items.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="border p-3 text-center text-slate-500"
                >
                  등록된 작업항목이 없습니다.
                </td>
              </tr>
            ) : (
              form.items.map((row, index) => (
                <tr key={row.itemId ?? `new-${index}`}>
                  <td className="border p-2">{index + 1}</td>
                  <td className="border p-1">
                    <Input
                      value={row.item}
                      disabled={disabled}
                      required
                      onChange={(e) =>
                        setForm((current) => ({
                          ...current,
                          items: current.items.map((item, i) =>
                            i === index
                              ? { ...item, item: e.target.value }
                              : item,
                          ),
                        }))
                      }
                    />
                  </td>
                  <td className="border p-1">
                    <Input
                      value={row.workMethod}
                      disabled={disabled}
                      onChange={(e) =>
                        setForm((current) => ({
                          ...current,
                          items: current.items.map((item, i) =>
                            i === index
                              ? { ...item, workMethod: e.target.value }
                              : item,
                          ),
                        }))
                      }
                    />
                  </td>
                  <td className="border p-1">
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      value={row.cost}
                      disabled={disabled}
                      onChange={(e) =>
                        setForm((current) => ({
                          ...current,
                          items: current.items.map((item, i) =>
                            i === index
                              ? { ...item, cost: Number(e.target.value) }
                              : item,
                          ),
                        }))
                      }
                    />
                  </td>
                  <td className="border p-1">
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      value={row.labor}
                      disabled={disabled}
                      onChange={(e) =>
                        setForm((current) => ({
                          ...current,
                          items: current.items.map((item, i) =>
                            i === index
                              ? { ...item, labor: Number(e.target.value) }
                              : item,
                          ),
                        }))
                      }
                    />
                  </td>
                  <td className="whitespace-nowrap border p-1">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={disabled || index === 0}
                      onClick={() => move(index, -1)}
                    >
                      ↑
                    </Button>{" "}
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={disabled || index === form.items.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      ↓
                    </Button>
                  </td>
                  <td className="border p-1">
                    {!readOnly && (
                      <Button
                        type="button"
                        variant="danger"
                        disabled={disabled}
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            items: current.items.filter((_, i) => i !== index),
                          }))
                        }
                      >
                        삭제
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="text-xs text-slate-600">
        계획 외부비용:{" "}
        {form.items
          .reduce((sum, row) => sum + (row.cost || 0), 0)
          .toLocaleString()}{" "}
        / 계획 내부공수:{" "}
        {form.items
          .reduce((sum, row) => sum + (row.labor || 0), 0)
          .toLocaleString()}{" "}
        M/H
      </div>
    </section>
  );
}
