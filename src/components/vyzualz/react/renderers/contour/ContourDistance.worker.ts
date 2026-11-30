import {buildContourField,type ContourFieldInput} from './ContourDistance'
self.onmessage=(event:MessageEvent<{id:number;input:ContourFieldInput}>)=>{
 try{const field=buildContourField(event.data.input);self.postMessage({id:event.data.id,field},{transfer:[field.data.buffer]})}
 catch(error){self.postMessage({id:event.data.id,error:error instanceof Error?error.message:String(error)})}
}
