import request from 'supertest';

export async function csrfRequest(app, method, path, { cookie, token, headers = {}, body } = {}) {
  const csrf = await request(app).get('/api/auth/csrf-token');
  const cookies = [csrf.headers['set-cookie'][0]];
  if (cookie) cookies.push(...(Array.isArray(cookie) ? cookie : [cookie]));
  const testRequest = request(app)[method](path)
    .set('X-CSRF-Token', token || csrf.body.csrfToken)
    .set('Cookie', cookies);
  for (const [key, value] of Object.entries(headers)) testRequest.set(key, value);
  if (body !== undefined) testRequest.send(body);
  return testRequest;
}

export async function register(app, payload) {
  const response = await csrfRequest(app, 'post', '/api/auth/register', { body: payload });
  if (response.status !== 201) {
    throw new Error(`Registration failed (${response.status}): ${JSON.stringify(response.body)}`);
  }
  return {
    ...response.body,
    cookies: response.headers['set-cookie'],
  };
}

export async function login(app, email, password) {
  const response = await csrfRequest(app, 'post', '/api/auth/login', {
    body: { email, password },
  });
  if (response.status !== 200) {
    throw new Error(`Login failed (${response.status}): ${JSON.stringify(response.body)}`);
  }
  return {
    ...response.body,
    cookies: response.headers['set-cookie'],
  };
}
