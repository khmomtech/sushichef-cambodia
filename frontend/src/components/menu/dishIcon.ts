import type {BrandIconName} from '../branding/iconAtlas';
export function dishIcon(category:string):BrandIconName{return category==='Rolls'?'maki':category==='Appetizers'?'tempura':category==='Drinks'?'drinks':category==='Soups'?'ramen':'sushi';}
