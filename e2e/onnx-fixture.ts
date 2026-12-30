// Minimal standard ONNX graph for testing the adapter's tensor and worker transport.
const number=(value:number):Buffer=>{
  const bytes=[]
  while(value>127){bytes.push((value&127)|128);value>>>=7}
  bytes.push(value)
  return Buffer.from(bytes)
}
const integer=(field:number,value:number)=>Buffer.concat([number(field*8),number(value)])
const binary=(field:number,value:Buffer|string)=>{
  const bytes=Buffer.from(value)
  return Buffer.concat([number(field*8+2),number(bytes.length),bytes])
}
const pack=(...fields:Buffer[])=>Buffer.concat(fields)
const typed=(name:string,dimensions:number[])=>pack(
  binary(1,name),
  binary(2,binary(1,pack(integer(1,1),binary(2,pack(...dimensions.map(n=>binary(1,integer(1,n)))))))),
)
export function constantOnnx(channels=5){
  const tensor=pack(...[1,channels,1].map(n=>integer(1,n)),integer(2,1),binary(9,Buffer.alloc(channels*4)))
  const node=pack(binary(2,'boxes'),binary(4,'Constant'),binary(5,pack(binary(1,'value'),binary(5,tensor),integer(20,4))))
  const graph=pack(binary(1,node),binary(2,'transport_fixture'),
    binary(11,typed('images',[1,3,320,320])),binary(12,typed('boxes',[1,channels,1])))
  return pack(integer(1,8),binary(7,graph),binary(8,integer(2,17)))
}
