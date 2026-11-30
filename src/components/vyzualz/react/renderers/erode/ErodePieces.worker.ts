import {buildErodePieces,type ErodePieceInput} from './ErodePieces'
self.onmessage=(event:MessageEvent<{id:number;input:ErodePieceInput}>)=>{
 try{const field=buildErodePieces(event.data.input);(self as unknown as Worker).postMessage({id:event.data.id,field},[field.data.buffer])}
 catch(error){(self as unknown as Worker).postMessage({id:event.data.id,error:error instanceof Error?error.message:String(error)})}
}
