import { WorkFeedback } from '@/components/common/WorkFeedback';

/** What stands between a form and being saved, at its end. */
export function Notices({ messages }: { messages: (string | false | null)[] }) {
  return messages.map(message => message && <div key={message} className="mt-4"><WorkFeedback error message={message} /></div>);
}
