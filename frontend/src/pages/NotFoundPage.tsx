import {Link} from 'react-router-dom';
import {useI18n} from '../lib/i18n';
import './InfoPages.css';
import './NotFoundPage.css';

/**
 * 404.
 *
 * The catch-all route used to render the homepage, so a mistyped or expired
 * link silently became the front page at the same URL — the visitor could not
 * tell anything had gone wrong, and a link checker saw a 200. This page says
 * what happened and offers the three destinations that matter.
 */
export function NotFoundPage(){
  const {t}=useI18n();
  return <div className="not-found">
    <div className="container not-found__inner">
      <span className="eyebrow">{t('notFoundEyebrow')}</span>
      <h1>{t('notFoundTitle')}</h1>
      <p>{t('notFoundBody')}</p>
      <div className="not-found__actions">
        <Link className="btn btn--primary btn--lg" to="/menu">{t('exploreMenu')}</Link>
        <Link className="btn btn--outline btn--lg" to="/contact">{t('findBranch')}</Link>
        <Link className="btn btn--ghost btn--lg" to="/account">{t('yourOrders')}</Link>
      </div>
    </div>
  </div>;
}
