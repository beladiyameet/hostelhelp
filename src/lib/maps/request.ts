export async function boundedJson(request:Request,limit:number):Promise<unknown> {
  const rd=request.body?.getReader();
  if(!rd)throw new Error("Missing body");
  const decoder=new TextDecoder("utf-8",{fatal:true});
  let size=0,text="";
  try{
    for(;;){
      const {done,value}=await rd.read();
      if(done)break;
      size+=value.length;
      if(size>limit){await rd.cancel();throw new Error("Body too large");}
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  }finally{rd.releaseLock();}
}
