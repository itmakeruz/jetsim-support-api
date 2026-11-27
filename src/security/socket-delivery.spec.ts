import { registerSocketSessions, secureEmit } from './socket-delivery';
describe('support socket delivery ACL',()=>{
 const socket=(principal:any)=>({data:{principal},emit:jest.fn(),disconnect:jest.fn()});
 const principal={user_id:1,exp:Math.floor(Date.now()/1000)+900};
 it('does not broadcast operator notifications to customers or revoked operators',async()=>{
  const operator=socket(principal),client=socket({uuid:'client',exp:principal.exp}),revoked=socket({...principal,user_id:2});
  const server:any={fetchSockets:jest.fn().mockResolvedValue([operator,client,revoked])};
  const sessions:any={validate:jest.fn(async p=>{if(p.user_id===2)throw new Error('Revoked');})};
  registerSocketSessions(server,sessions);
  await secureEmit(server,null,'notification',{ticket:7});
  expect(operator.emit).toHaveBeenCalledTimes(1);expect(client.emit).not.toHaveBeenCalled();
  expect(revoked.emit).not.toHaveBeenCalled();expect(revoked.disconnect).toHaveBeenCalledWith(true);
 });
 it('does not leak an assigned conversation to another operator',async()=>{
  const owner=socket(principal), other=socket({...principal,user_id:2});
  const server:any={fetchSockets:async()=>[owner,other]};
  registerSocketSessions(server,{validate:jest.fn()} as any,{tickets:{findUnique:async()=>({operator_id:1,user_id:44})}});
  await secureEmit(server,null,'notification',{ticket_id:7,last_message:'private'});
  expect(owner.emit).toHaveBeenCalled();expect(other.emit).not.toHaveBeenCalled();
 });
 it('never sends after access-token expiry even if the socket remains connected',async()=>{
  const expired=socket({...principal,exp:1});const server:any={in:()=>({fetchSockets:async()=>[expired]})};
  registerSocketSessions(server,{validate:jest.fn()} as any);
  await secureEmit(server,'operator:1','message',{});
  expect(expired.emit).not.toHaveBeenCalled();expect(expired.disconnect).toHaveBeenCalled();
 });
 it('signals the unassigned queue without sending private message data',async()=>{
  const operator=socket(principal); const server:any={fetchSockets:async()=>[operator]};
  registerSocketSessions(server,{validate:jest.fn()} as any,{tickets:{findUnique:async()=>({operator_id:null,user_id:44})}});
  await secureEmit(server,null,'notification',{ticket_id:7,last_message:'private',phone:'secret'});
  expect(operator.emit).toHaveBeenCalledWith('notification',{refresh:true});
 });

});
