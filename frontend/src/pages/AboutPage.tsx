import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {getMenu,getStores} from '../lib/api';
import {Split} from '../components/home/SplitText';
import {useI18n} from '../lib/i18n';
import './InfoPages.css';

/**
 * Our story.
 *
 * `/about` used to render the homepage and scroll to its story block, so the nav
 * item "Our story" showed four pages of the front page first. This is the story,
 * and the only figures it quotes are read from the API.
 *
 * Deliberately absent: founding year, founder biography, awards, "since 19xx".
 * None of that exists in the codebase, and inventing it on an About page is the
 * easiest way to put a false claim on a live site.
 */
export function AboutPage(){
  const {t}=useI18n();
  const [counts,setCounts]=useState<{items:number;categories:number;branches:number}|null>(null);

  useEffect(()=>{
    let alive=true;
    Promise.allSettled([getMenu(),getStores()]).then(([menu,stores])=>{
      if(!alive)return;
      setCounts({
        items:menu.status==='fulfilled'?menu.value.items.length:0,
        categories:menu.status==='fulfilled'?menu.value.categories.length:0,
        branches:stores.status==='fulfilled'?stores.value.stores.length:0,
      });
    });
    return ()=>{alive=false;};
  },[]);

  return <div className="about-page">
    <div className="container">
      <div className="page-heading">
        <span className="eyebrow">{t('homeEyebrowRestaurant')}</span>
        <h1 className="ed-split"><Split>{t('aboutTitle1')}</Split><br/><Split>{t('aboutTitle2')}</Split></h1>
        <p>{t('aboutIntro')}</p>
      </div>

      <div className="about-page__body">
        <div>
          <p>{t('aboutBody1')}</p>
          <p>{t('aboutBody2')}</p>
          <p>{t('aboutBody3')}</p>
        </div>
        <dl className="about-page__facts">
          <div><dt>{t('factDishes')}</dt><dd>{counts?counts.items:'—'}</dd></div>
          <div><dt>{t('factCategories')}</dt><dd>{counts?counts.categories:'—'}</dd></div>
          <div><dt>{t('factBranches')}</dt><dd>{counts?counts.branches:'—'}</dd></div>
        </dl>
      </div>

      <section className="about-page__close">
        <h2>{t('hungryYet')}</h2>
        <div className="about-page__actions">
          <Link className="btn btn--primary btn--lg" to="/menu">{t('exploreMenu')}</Link>
          <Link className="btn btn--outline btn--lg" to="/contact">{t('findBranch')}</Link>
        </div>
      </section>
    </div>
  </div>;
}

