import test from 'node:test';import assert from 'node:assert/strict';import {classify} from '../tools/download-routing/policy.mjs';
test('official YUP inventory redirect remains routable without allowing hostname lookalikes',()=>{
assert.equal(classify(new URL('https://aws-yup-distr-04.gaijinent.com/b74aa92e57eaa6a5ad6d0447405ca466b81c56d4.yup')),'source');
for(const url of ['http://aws-yup-distr-04.gaijinent.com/file.yup','https://aws-yup-distr-04.gaijinent.com.evil.test/file.yup','https://evil-gaijinent.com/file.yup','https://aws-yup-distr-04.gaijinent.com:8443/file.yup'])assert.throws(()=>classify(new URL(url)));
});
