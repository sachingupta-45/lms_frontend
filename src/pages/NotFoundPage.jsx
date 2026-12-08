import { Link, isRouteErrorResponse, useRouteError } from 'react-router';
import Icon from '../components/Icon';

export function NotFoundPage() {
  return (
    <div className="fullload">
      <div className="card state">
        <span className="si"><Icon name="alert" /></span>
        <h2>Page not found</h2>
        <p>The link may be old, or the page was moved</p>
        <Link className="btn pri" to="/">Go home</Link>
      </div>
    </div>
  );
}

/** Shown when a page crashes while rendering */
export function ErrorPage() {
  const error = useRouteError();
  const msg = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : error?.message;
  return (
    <div className="fullload">
      <div className="card state">
        <span className="si"><Icon name="alert" /></span>
        <h2>Something went wrong</h2>
        <p>{msg || 'An unexpected error happened.'}</p>
        <button className="btn pri" onClick={() => window.location.reload()}>Reload the page</button>
      </div>
    </div>
  );
}
