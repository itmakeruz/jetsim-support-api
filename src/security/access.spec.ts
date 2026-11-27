jest.mock('../message-hendler/opanai',()=>({createMessage:jest.fn()}));
import { AtGuard } from '../auth/auth.guard';
import { OperatorService } from '../operator/operator.service';
import { validateAttachment } from './attachment';
const sharp: typeof import('sharp').default = require('sharp');
describe('support privilege and attachment boundaries',()=>{
 const guard=new AtGuard({} as any);
 const context=(path:string):any=>({switchToHttp:()=>({getRequest:()=>({path})})});
 it('rejects client principals on operator routes and non-superadmins on signup',()=>{
  expect(()=>guard.handleRequest(null,{type:'client'},null,context('/chat/operator/users'))).toThrow();
  expect(()=>guard.handleRequest(null,{type:'operator',role:'OPERATOR'},null,context('/chat/auth/signup'))).toThrow();
  expect(guard.handleRequest(null,{type:'operator',role:'SUPER_ADMIN'},null,context('/chat/auth/signup'))).toHaveProperty('role','SUPER_ADMIN');
 });
 it('does not read another operator ticket by ID',async()=>{
  const db:any={tickets:{findFirst:jest.fn().mockResolvedValue(null)},messages:{findMany:jest.fn()}};
  const service=new OperatorService(db,{} as any,{} as any,{} as any,{} as any);
  await expect(service.ticketChatsById({id:42} as any,{user_id:7,role:'OPERATOR'},'ru')).rejects.toMatchObject({status:404});
  expect(db.tickets.findFirst.mock.calls[0][0].where).toEqual({id:42,operator_id:7});expect(db.messages.findMany).not.toHaveBeenCalled();
 });
 it('rejects SVG/HTML disguised as images and oversized files',async()=>{
  await expect(validateAttachment({buffer:Buffer.from('<svg onload="x"/>'),mimetype:'image/png'} as any)).rejects.toMatchObject({status:400});
  await expect(validateAttachment({buffer:Buffer.alloc(20*1024*1024+1),mimetype:'text/plain'} as any)).rejects.toMatchObject({status:400});
 });
 it('reencodes images rather than trusting MIME or filename',async()=>{
  const file:any={buffer:await sharp({create:{width:2,height:2,channels:3,background:'white'}}).png().toBuffer(),mimetype:'image/png'};
  expect(await validateAttachment(file)).toBe('.webp');expect((await sharp(file.buffer).metadata()).format).toBe('webp');
 });
});
