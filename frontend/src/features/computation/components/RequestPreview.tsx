import { previewRequest } from "../remoteValidation";
import type { RemoteTaskId } from "../remoteTypes";
export function RequestPreview({
  taskId,
  parameters,
}: {
  taskId: RemoteTaskId;
  parameters: unknown;
}) {
  try {
    const preview = previewRequest(taskId, parameters);
    return (
      <div className="request-preview">
        <h4>Exact request preview</h4>
        <pre>{preview.body}</pre>
        <p>
          {preview.bytes} bytes · UTF-8 body only; excludes headers and
          transport overhead.
        </p>
      </div>
    );
  } catch {
    return (
      <p className="muted">
        Select a category to prepare the request preview. Nothing has been sent.
      </p>
    );
  }
}
