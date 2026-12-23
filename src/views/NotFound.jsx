import Link from '../components/Link.jsx';
import { useDocumentTitle } from '../lib/hooks.js';

export default function NotFound({ title = 'This page is 86’d.', body = "It's off the menu, or it never was. Let's get you back to the kitchen." }) {
  useDocumentTitle('Not found');
  return (
    <div className="page container">
      <div className="empty" style={{ marginTop: 48 }}>
        <h1 className="empty__title">{title}</h1>
        <p>{body}</p>
        <Link to="/" className="btn btn-primary">
          Back to Pulse
        </Link>
      </div>
    </div>
  );
}
