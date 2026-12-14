import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collect, render, summarise } from './profile.mjs';

const sample = {
  asOf:'2026-01-03', total:12, repos:7,
  dates:['2025-01-01','2025-12-27','2025-12-28','2025-12-29','2026-01-01','2026-01-02'],
  languages:{Python:500,JavaScript:250,HTML:125,CSS:50,'A&B':40,Ruby:25,TypeScript:10}
};

test('Streaks respect year boundaries, gaps and an unfinished day',()=>{
  const r=summarise(sample);
  assert.deepEqual([r.active,r.best,r.streak],[5,3,2]);
  assert.deepEqual(r.bars.slice(-2),[{month:'Dec',value:3},{month:'Jan',value:2}]);
  assert.equal(summarise({...sample,asOf:'2026-01-04'}).streak,0);
  assert.equal(summarise({...sample,dates:[]}).best,0);
});
test('Language share, grouped tail, XML escaping and eight assets',()=>{
  const r=summarise(sample);
  assert.deepEqual(r.shares[0],['Python',.5]);
  assert.deepEqual(r.shares.at(-1),['Other',.035]);
  const assets=render(sample);
  assert.equal(Object.keys(assets).length,8);
  assert.ok(assets.languages.includes('A&amp;B'));
  for(const s of Object.values(assets))assert.doesNotMatch(s,/NaN|undefined|Infinity|<script/);
  assert.equal(assets.calendar.match(/fill="#61F1D5"/g).length,5);
});
test('Bad input cannot replace usable charts',async()=>{
  assert.throws(()=>render({...sample, languages:{}}));
  assert.throws(()=>render({...sample,total:1}));
  await assert.rejects(collect('demo','test',async()=>({ok:false,status:500})));
  await assert.rejects(collect('demo','test',async()=>({ok:true,json:async()=>({errors:[{message:'partial'}]})})));
});
test('Pagination collects the calendar once and excludes forks from language counts',async()=>{
  let calls=0;
  const days=Array.from({length:365},(_,i)=>({date:new Date(Date.now()-i*86400000).toISOString().slice(0,10),contributionCount:i<4?2:0}));
  const request=async(_url,config)=>{
    const {variables:v}=JSON.parse(config.body);
    calls++;
    assert.equal(v.includeCalendar,calls===1);
    assert.equal(v.after,calls===1?null:'next');
    const repo=(isFork,size)=>({isFork,languages:{edges:[{node:{name:'Python'},size}]}});
    const user={repositories:{totalCount:4,nodes:[repo(false,50),repo(true,9000)],
      pageInfo:{hasNextPage:calls===1,endCursor:'next'}}};
    if (v.includeCalendar) user.contributionsCollection={contributionCalendar:{weeks:[{contributionDays:days}]}};
    return {ok:true,json:async()=>({data:{user}})};
  };
  const s=await collect('demo','test',request);
  assert.deepEqual([s.repos,s.total,s.dates.length,s.languages.Python,calls],[4,8,4,100,2]);
});
