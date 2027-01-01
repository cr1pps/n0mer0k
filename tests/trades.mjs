import {test} from 'node:test';
import assert from 'node:assert/strict';
import {viewerCash,tradeSides,cashTerms,tradeConfirmation} from '../src/lib/socialPresentation.ts';
for(const incoming of [true,false])for(const cash of [-500,0,500]){
 test('exchange terms incoming='+incoming+' cash='+cash,()=>{
  const offer={give:'А777МР 97',want:'С999СС 77',incoming,cash};
  const sides=tradeSides(offer);
  const amount=viewerCash(offer);
  assert.equal(amount,incoming&&cash?-cash:cash);
  const label=!cash?'Без доплаты':(cash>0)!==incoming?'Я доплачиваю 500 ₽':'Мне доплачивают 500 ₽';
  assert.equal(cashTerms(amount),label);
  const expected=incoming?'Отдаю С999СС 77 · получаю А777МР 97. ':'Отдаю А777МР 97 · получаю С999СС 77. ';
  assert.equal(tradeConfirmation(sides.give,sides.want,amount),expected+label+'.');
 });
}
