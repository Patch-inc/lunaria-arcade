import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LANGUAGES} from '../app/src/main/assets/www/flags.mjs';
import {cardText} from '../app/src/main/assets/www/cards-i18n.mjs';
import {nearbyText} from '../app/src/main/assets/www/nearby-i18n.mjs';
import {cahText} from '../app/src/main/assets/www/cah-i18n.mjs';
import {unoText} from '../app/src/main/assets/www/uno-i18n.mjs';

const read=file=>readFileSync(new URL('../app/src/main/'+file,import.meta.url),'utf8');
const locales=LANGUAGES.map(([lang])=>lang).sort();
const keys=obj=>Object.keys(obj).sort();
const params=text=>(text.match(/\{\w+\}|%\d+\$[sd]/g)||[]).sort();
function check(row,model,where){
  if(typeof model==='string'){
    assert.equal(typeof row,'string',where);
    assert.ok(row.trim()&&!row.includes('\ufffd'),where);
    assert.deepEqual(params(row),params(model),where);
  }else{
    assert.equal(Array.isArray(row),Array.isArray(model),where);
    assert.deepEqual(keys(row),keys(model),where);
    for(const key of keys(model))check(row[key],model[key],where+'.'+key);
  }
}
test('Every locale ships its own UI, game lessons and matching placeholders',()=>{
  const main=JSON.parse(read('assets/www/strings.json'));
  assert.ok(keys(main.en).filter(k=>k.startsWith('tg')).length>=12);
  for(const name of ['main','cards-i18n','cah-i18n','uno-i18n','nearby-i18n','cover-copy','lounge-text','casino-tips','meld-tips','table-lessons','italian-summary']){
    // Inspect the source tables before English fallback, including lists stored with separators.
    const book=name==='main'?main:JSON.parse(read('assets/www/'+name+'.mjs').match(/^const \w+\s*=\s*(\{\n[\s\S]+?\n\});/m)[1]);
    assert.deepEqual(keys(book),locales,name);
    const split=v=>typeof v==='string'?v.split('|'):v;
    for(const lang of locales)check(split(book[lang]),split(book.en),name+'.'+lang);
  }
});
test('Game-specific terms stay separate in all languages',()=>{
  for(const lang of locales){
    assert.match(cardText(lang,'sevenBust'),/7½/);
    assert.doesNotMatch(cardText(lang,'full'),/\b8\b/);
    assert.equal(cahText(lang,'guide').length,7);
    assert.equal(new Set(unoText(lang,'colors')).size,4);
    for(const key of ['lounge','nearby-location','nearby-services','nearby-advertise','nearby-scan','nearby-radio'])
      assert.ok(nearbyText(lang,key)?.trim(),lang+' '+key);
  }
});
test('Native Nearby instructions and code confirmation are complete in every app locale',()=>{
  for(const file of ['nearby_dialogs','nearby_permissions']){
    const native=lang=>Object.fromEntries([...read('res/values'+(lang==='en'?'':'-'+lang)+'/'+file+'.xml')
      .matchAll(/<string name="(\w+)">([\s\S]*?)<\/string>/g)].map(([,k,v])=>[k,v]));
    const model=native('en');
    assert.ok(keys(model).length>=7);
    for(const lang of locales) check(native(lang),model,file+' '+lang);
  }
});
test('Nearby can start advertising on Android 13+ where Play services checks both Wi-Fi permissions',()=>{
  const manifest=read('AndroidManifest.xml');
  for(const perm of ['ACCESS_WIFI_STATE','CHANGE_WIFI_STATE']){
    const entries=[...manifest.matchAll(/<uses-permission\b[^>]+>/g)].map(m=>m[0]).filter(v=>v.includes('"android.permission.'+perm+'"'));
    assert.equal(entries.length,1,perm);
    assert.doesNotMatch(entries[0],/maxSdkVersion/);
  }
});
