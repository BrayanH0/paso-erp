import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { openDatabase } from '../server/database.mjs';
import { createApp } from '../server/app.mjs';
import { cashStatus } from '../server/domain.mjs';

// Pruebas de regresión de la remediación de la ronda 1 de QA (qa-final/REMEDIACION.md).
describe('Remediación QA: DEF-01 y DEF-04',()=>{
  let db,server,base;
  async function request(path,{body,cookie}={}) {
    const response=await fetch(`${base}/api${path}`,{method:body===undefined?'GET':'POST',headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
    return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
  }
  async function login(role='admin') {
    const credentials={admin:['admin@paso.pe','Admin123!'],seller:['ventas@paso.pe','Ventas123!'],warehouse:['almacen@paso.pe','Almacen123!']}[role];
    const result=await request('/auth/login',{body:{email:credentials[0],password:credentials[1]}});
    assert.equal(result.status,200);return result.cookie;
  }
  const counts=()=>({
    sales:db.prepare('SELECT COUNT(*) AS n FROM sales').get().n,
    moves:db.prepare('SELECT COUNT(*) AS n FROM stock_movements').get().n,
    cash:db.prepare('SELECT COUNT(*) AS n FROM cash_movements').get().n,
  });
  beforeEach(async()=>{db=openDatabase(':memory:');server=createApp(db);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base=`http://127.0.0.1:${server.address().port}`;});
  afterEach(async()=>{await new Promise(resolve=>server.close(resolve));db.close();});

  it('DEF-01: rechaza la venta si el precio cambió desde que se armó el carrito',async()=>{
    const seller=await login('seller');
    const {price,stock}=db.prepare('SELECT price,stock FROM products WHERE id=1').get();
    db.prepare('UPDATE products SET price=price+4000 WHERE id=1').run();
    const before=counts(),cashBefore=cashStatus(db).expected;
    const result=await request('/sales',{cookie:seller,body:{items:[{product_id:1,quantity:1}],payment_method:'cash',request_id:randomUUID(),expected_total:price}});
    assert.equal(result.status,409);
    assert.match(result.body.error,/precio.*cambió.*Nuevo total: S\/ /);
    assert.deepEqual(counts(),before);
    assert.equal(db.prepare('SELECT stock FROM products WHERE id=1').get().stock,stock);
    assert.equal(cashStatus(db).expected,cashBefore);
  });
  it('DEF-01: registra la venta cuando el total mostrado coincide',async()=>{
    const seller=await login('seller');
    const {price}=db.prepare('SELECT price FROM products WHERE id=1').get();
    const result=await request('/sales',{cookie:seller,body:{items:[{product_id:1,quantity:2}],payment_method:'cash',request_id:randomUUID(),expected_total:price*2}});
    assert.equal(result.status,201);assert.equal(result.body.total,price*2);
  });
  it('DEF-01: un total mostrado inválido se rechaza sin registrar nada',async()=>{
    const seller=await login('seller');const before=counts();
    const result=await request('/sales',{cookie:seller,body:{items:[{product_id:1,quantity:1}],payment_method:'cash',request_id:randomUUID(),expected_total:'abc'}});
    assert.equal(result.status,400);assert.deepEqual(counts(),before);
  });
  it('DEF-04: no recibe mercadería de una variante desactivada después de comprarla',async()=>{
    const admin=await login(),warehouse=await login('warehouse');
    const stock=db.prepare('SELECT stock FROM products WHERE id=3').get().stock;
    const purchase=await request('/purchases',{cookie:admin,body:{supplier_id:1,items:[{product_id:3,quantity:4,unit_cost:200}],note:'Compra de prueba DEF-04'}});
    assert.equal(purchase.status,201);
    db.prepare('UPDATE products SET active=0 WHERE id=3').run();
    const before=counts();
    const receive=await request(`/purchases/${purchase.body.id}/receive`,{cookie:warehouse,body:{}});
    assert.equal(receive.status,400);assert.match(receive.body.error,/desactivada/);
    assert.equal(db.prepare('SELECT stock FROM products WHERE id=3').get().stock,stock);
    assert.equal(db.prepare('SELECT status FROM purchases WHERE id=?').get(purchase.body.id).status,'pending');
    assert.deepEqual(counts(),before);
    db.prepare('UPDATE products SET active=1 WHERE id=3').run();
    assert.equal((await request(`/purchases/${purchase.body.id}/receive`,{cookie:warehouse,body:{}})).status,201);
    assert.equal(db.prepare('SELECT stock FROM products WHERE id=3').get().stock,stock+4);
  });
});

// DEF-06: en la web publicada no deben mostrarse ni descargarse las cuentas de prueba.
describe('Remediación QA: DEF-06 cuentas de prueba',()=>{
  let db,server,base;
  async function start(options) {db=openDatabase(':memory:');server=createApp(db,options);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base=`http://127.0.0.1:${server.address().port}`;}
  afterEach(async()=>{await new Promise(resolve=>server.close(resolve));db.close();});

  it('DEF-06: sin modo demo, /api/config no entrega cuentas y app.js no contiene contraseñas',async()=>{
    await start({demo:false});
    const config=await (await fetch(`${base}/api/config`)).json();
    assert.deepEqual(config,{demo:false,accounts:[]});
    const script=await (await fetch(`${base}/app.js`)).text();
    for (const secret of ['Admin123!','Ventas123!','Almacen123!']) assert.equal(script.includes(secret),false,`app.js contiene ${secret}`);
  });
  it('DEF-06: con modo demo, /api/config entrega las tres cuentas y cada una inicia sesión',async()=>{
    await start({demo:true});
    const config=await (await fetch(`${base}/api/config`)).json();
    assert.equal(config.demo,true);
    assert.deepEqual(config.accounts.map(a=>a.role),['admin','seller','warehouse']);
    for (const account of config.accounts) {
      const response=await fetch(`${base}/api/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account.email,password:account.password})});
      assert.equal(response.status,200,account.email);
    }
  });
});
