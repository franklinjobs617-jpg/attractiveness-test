// Low-cardinality event names keep the cause visible in standard GA4 reports.
// Never forward the exception, filename, browser string or photo measurements.
const causes = new Set([
  "file_size","file_type","image_dimensions","small_image","multiple_files",
  "heic_decode","decode","decode_timeout","canvas_unavailable",
  "no_face","multiple_faces","small_face","pose","unclear_features",
  "cropped","exposure","blur","file_read","model_load","model_timeout",
  "analysis","render","camera_denied","camera_unavailable","camera_capture"
]);
export function diagnose(reason,route="initial",recovered=false){
  if(!causes.has(reason)||!["initial","compare","retake"].includes(route)) return false;
  if(window.fscAnalyticsAllowed!==true || typeof window.gtag!=="function" ||
     document.querySelector('meta[name="robots"][content*="noindex"]')) return false;
  try{
    window.gtag("event",(recovered?"fsc_recovered":"fsc_error_"+reason),{
      send_to:"G-98LJG0BNMW",tool_id:"attractiveness_test",content_group:reason,
      fsc_route:route,report_version:"3.2"
    });
    return true;
  }catch{return false}
}
export async function beforeDeadline(promise,duration,error){
  let timer;
  try{
    return await Promise.race([promise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(error),duration);
    })]);
  }finally{clearTimeout(timer)}
}
