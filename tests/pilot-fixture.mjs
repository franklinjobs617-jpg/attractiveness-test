import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
export const example={portrait:"one",light:"even",direction:"front",expression:"neutral",backdrop:"simple",framing:"clear"};
export function reply(record){
  return Response.json({status:"completed",usage:{input_tokens:800,input_tokens_details:{cached_tokens:0},output_tokens:80},output:[{content:[{type:"output_text",text:JSON.stringify(record)}]}]});
}
export function pilot(){
  const database=new DatabaseSync(":memory:");
  database.exec(readFileSync(new URL("../scripts/profile-vision/invites.sql",import.meta.url),"utf8"));
  const now=Math.floor(Date.now()/1000);
  function insert(value,expires=now+300){
    const hash=createHash("sha256").update(value).digest("hex");
    database.prepare("INSERT INTO photo_invites(token_hash, expires) VALUES (?,?)").run(hash,expires);
  }
  const env={
    FSC_PILOT_HOST:"trial.facescorecard.pages.dev",FSC_PILOT_MODE:"invited-adults-v1",
    FSC_PILOT_KEY:"no-external-network-in-this-test",
    PHOTO_INVITES:{prepare:sql=>({bind:(...values)=>({first:async()=>{
      const args=[];
      const normalized=sql.replace(/\?(\d+)/g,(_,i)=>{args.push(values[i-1]);return "?";});
      return database.prepare(normalized).get(...args);
    }})})},
  };
  return {env,insert,database,now};
}
