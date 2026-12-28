import {planShot} from './bot.mjs';
self.onmessage=({data})=>{try{self.postMessage(planShot(data.balls,data.match,data.level,data.seed));}catch{self.postMessage(null);}};
