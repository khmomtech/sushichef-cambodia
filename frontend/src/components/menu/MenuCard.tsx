import {Button} from '../ui/Button';
import {DishArt} from './DishArt';
/**
 * `imageUrl` is the real product photo (API-relative); `null` means the dish has
 * no photo and the card shows the category illustration instead.
 */
export type Dish={id:string;name:string;category:string;price:number;description?:string;imageUrl?:string|null};
export function MenuCard({item,onDetails}:{item:Dish;onDetails:(item:Dish)=>void}){return <article className="dish-card"><button className={'dish-art '+(item.imageUrl?'has-photo':'')} onClick={()=>onDetails(item)} aria-label={'View '+item.name}><DishArt name={item.name} category={item.category} imageUrl={item.imageUrl}/></button><div className="dish-content"><span className="eyebrow">{item.category}</span><h3>{item.name}</h3>{item.description&&<p>{item.description}</p>}<div className="dish-bottom">
    {/* 23 dishes in the menu carry priceCents 0 and say "price at the counter"
        in their description; rendering that as $0.00 invented a free dish. */}
    <strong>{item.price>0?`$${item.price.toFixed(2)}`:'Ask at counter'}</strong>
    <Button variant="outline" size="sm" onClick={()=>onDetails(item)}>View dish</Button></div></div></article>;}
