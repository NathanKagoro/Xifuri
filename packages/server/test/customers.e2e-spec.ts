import request = require('supertest');
import { faker } from '@faker-js/faker';
import { app, AuthorizationHeader, orgainzationId } from './init-app-test';
import { authHeaders, createCustomer, createServiceItem } from './_utils/gl';

describe('Customers (e2e)', () => {
  it('/customers (POST)', () => {
    return request(app.getHttpServer())
      .post('/customers')
      .set('organization-id', orgainzationId)
      .set('Authorization', AuthorizationHeader)
      .send({
        customerType: 'business',
        currencyCode: 'USD',
        displayName: faker.commerce.productName(),
        email: faker.internet.email(),
        firstName: faker.person.firstName(),
        lastName: faker.person.lastName(),
      })
      .expect(201);
  });

  it('/customers/:id (GET)', async () => {
    const response = await request(app.getHttpServer())
      .post('/customers')
      .set('organization-id', orgainzationId)
      .set('Authorization', AuthorizationHeader)
      .send({
        customerType: 'business',
        currencyCode: 'USD',
        displayName: faker.commerce.productName(),
        email: faker.internet.email(),
        firstName: faker.person.firstName(),
        lastName: faker.person.lastName(),
      });
    const customerId = response.body.id;

    return request(app.getHttpServer())
      .get(`/customers/${customerId}`)
      .set('organization-id', orgainzationId)
      .set('Authorization', AuthorizationHeader)
      .expect(200);
  });

  it('/customers/:id (DELETE)', async () => {
    const response = await request(app.getHttpServer())
      .post('/customers')
      .set('organization-id', orgainzationId)
      .set('Authorization', AuthorizationHeader)
      .send({
        customerType: 'business',
        currencyCode: 'USD',
        displayName: faker.commerce.productName(),
        email: faker.internet.email(),
        firstName: faker.person.firstName(),
        lastName: faker.person.lastName(),
      });
    const customerId = response.body.id;

    return request(app.getHttpServer())
      .delete(`/customers/${customerId}`)
      .set('organization-id', orgainzationId)
      .set('Authorization', AuthorizationHeader)
      .expect(200);
  });

  it('/customers/:id (PUT)', async () => {
    const response = await request(app.getHttpServer())
      .post('/customers')
      .set('organization-id', orgainzationId)
      .set('Authorization', AuthorizationHeader)
      .send({
        customerType: 'business',
        currencyCode: 'USD',
        displayName: faker.commerce.productName(),
        email: faker.internet.email(),
        firstName: faker.person.firstName(),
        lastName: faker.person.lastName(),
      });
    const customerId = response.body.id;

    return request(app.getHttpServer())
      .put(`/customers/${customerId}`)
      .set('organization-id', orgainzationId)
      .set('Authorization', AuthorizationHeader)
      .send({
        customerType: 'business',
        currencyCode: 'USD',
        displayName: faker.commerce.productName(),
        email: faker.internet.email(),
        firstName: faker.person.firstName(),
        lastName: faker.person.lastName(),
      })
      .expect(200);
  });

  it('refuses to delete a customer with invoices, and says why', async () => {
    const customerId = await createCustomer('USD');
    const itemId = await createServiceItem();
    await request(app.getHttpServer())
      .post('/sale-invoices')
      .set(authHeaders())
      .send({
        customerId,
        invoiceDate: '2099-01-01',
        dueDate: '2099-02-01',
        invoiceNo: faker.string.uuid(),
        delivered: true,
        entries: [{ index: 1, itemId, quantity: 1, rate: 1000 }],
      })
      .expect(201);

    const res = await request(app.getHttpServer())
      .delete(`/customers/${customerId}`)
      .set(authHeaders())
      .expect(409);
    expect(res.body.errors[0].type).toBe('CUSTOMER_HAS_TRANSACTIONS');
  });
});
