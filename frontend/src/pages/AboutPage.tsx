import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {getMenu,getStores} from '../lib/api';
import {Split} from '../components/home/SplitText';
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
        <span className="eyebrow">Our restaurant</span>
        <h1 className="ed-split"><Split>Good food, made</Split><br/><Split>To order</Split></h1>
        <p>Japanese cooking in Phnom Penh — sushi, rolls, and something warm on the side.</p>
      </div>

      <div className="about-page__body">
        <div>
          <p>Sushi Chef serves Japanese cuisine across Phnom Penh. From sashimi and California rolls to bento and yakitori, dishes are prepared to order at the branch nearest you.</p>
          <p>The menu on this site is the menu the kitchen works from: prices, availability and categories are read from the same records the staff edit. When a dish runs out it disappears here too, rather than sitting on the site as an order nobody can fill.</p>
          <p>Order for delivery inside the city, or order ahead and collect from a branch — pay in cash when it arrives.</p>
        </div>
        <dl className="about-page__facts">
          <div><dt>Dishes on the menu</dt><dd>{counts?counts.items:'—'}</dd></div>
          <div><dt>Categories</dt><dd>{counts?counts.categories:'—'}</dd></div>
          <div><dt>Branches in Phnom Penh</dt><dd>{counts?counts.branches:'—'}</dd></div>
        </dl>
      </div>

      <section className="about-page__close">
        <h2>Hungry yet?</h2>
        <div className="about-page__actions">
          <Link className="btn btn--primary btn--lg" to="/menu">Explore the menu</Link>
          <Link className="btn btn--outline btn--lg" to="/contact">Find a branch</Link>
        </div>
      </section>
    </div>
  </div>;
}

