import {createContext,useCallback,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';

/**
 * The cart, in one place.
 *
 * Before this the cart was a hardcoded three-item array inside CartPage, so
 * pressing "Add" nowhere existed and the cart always showed the same three
 * dishes. It now holds real menu items, survives a reload, and is the single
 * source the cart page and the header badge read from.
 *
 * Money is stored in cents, matching the API, so nothing is lost to float
 * rounding on the way to the totals.
 */

export type CartLine={
  id:string;
  name:string;
  priceCents:number;
  category:string;
  quantity:number;
};

type CartContextValue={
  items:CartLine[];
  add:(item:Omit<CartLine,'quantity'>,quantity?:number)=>void;
  setQuantity:(id:string,quantity:number)=>void;
  remove:(id:string)=>void;
  clear:()=>void;
  count:number;
  subtotalCents:number;
};

const CartContext=createContext<CartContextValue|null>(null);
const STORAGE_KEY='sushichef.cart.v1';

function readStored():CartLine[]{
  try{
    const raw=localStorage.getItem(STORAGE_KEY);
    if(!raw)return [];
    const parsed:unknown=JSON.parse(raw);
    if(!Array.isArray(parsed))return [];
    // Anything malformed is dropped rather than rendered as "NaN".
    return parsed.filter((line):line is CartLine=>
      typeof line==='object'&&line!==null&&
      typeof (line as CartLine).id==='string'&&
      typeof (line as CartLine).name==='string'&&
      Number.isFinite((line as CartLine).priceCents)&&
      Number.isInteger((line as CartLine).quantity)&&(line as CartLine).quantity>0);
  }catch{
    return [];
  }
}

export function CartProvider({children}:{children:ReactNode}){
  const [items,setItems]=useState<CartLine[]>(readStored);

  useEffect(()=>{
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(items));}
    catch{/* Private mode or quota: the cart still works for this session. */}
  },[items]);

  const add=useCallback((item:Omit<CartLine,'quantity'>,quantity=1)=>{
    setItems(current=>{
      const existing=current.find(line=>line.id===item.id);
      if(existing){
        // Same dish again: bump the quantity instead of adding a duplicate row.
        return current.map(line=>line.id===item.id?{...line,quantity:line.quantity+quantity}:line);
      }
      return [...current,{...item,quantity}];
    });
  },[]);

  const setQuantity=useCallback((id:string,quantity:number)=>{
    setItems(current=>quantity<1?current.filter(line=>line.id!==id):current.map(line=>line.id===id?{...line,quantity}:line));
  },[]);

  const remove=useCallback((id:string)=>{
    setItems(current=>current.filter(line=>line.id!==id));
  },[]);

  const clear=useCallback(()=>setItems([]),[]);

  const value=useMemo<CartContextValue>(()=>({
    items,
    add,
    setQuantity,
    remove,
    clear,
    count:items.reduce((sum,line)=>sum+line.quantity,0),
    subtotalCents:items.reduce((sum,line)=>sum+line.priceCents*line.quantity,0),
  }),[items,add,setQuantity,remove,clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(){
  const value=useContext(CartContext);
  if(!value)throw new Error('useCart must be used inside <CartProvider>');
  return value;
}
