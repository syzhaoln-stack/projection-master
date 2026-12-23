import {icon} from '../print/icons.js';
import './chapter-entry.css';
export const chapterLink=`<button type="button" class="open-book" aria-haspopup="dialog" aria-label="打开章节配套练习" title="打开章节配套练习">章节${icon('down',13)}</button>`;
let book;
export function chapterEntry(){
 document.getElementById('brand').insertAdjacentHTML('beforeend',chapterLink);
 const show=async(n,alternate)=>{
  book??=import('./chapter-book.js').then(m=>m.makeBook());
  (await book).open(n,alternate);
 };
 document.addEventListener('click',event=>{
  if(event.target.closest('.open-book'))show();
 });
 const u=new URL(location.href);
 const n=Number(u.searchParams.get('chapter'));
 if(Number.isInteger(n)&&n>=1&&n<=13)return show(n,u.searchParams.get('variant')==='b');
}
