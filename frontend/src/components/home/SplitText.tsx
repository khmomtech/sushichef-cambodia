/**
 * Split-case text: the CSS upper-cases the line and every "i" is wrapped so it
 * stays lowercase — "A little Japan" renders as "A LiTTLE JAPAN".
 *
 * Lives in its own file because both the hero slider and the page bands use it.
 */
export function Split({children}:{children:string}){
  const parts=children.split(/i/i);
  if(parts.length===1)return <>{children}</>;
  const [first,...rest]=parts;
  return <>{first}{rest.map((part,index)=><span key={index}><i>i</i>{part}</span>)}</>;
}
