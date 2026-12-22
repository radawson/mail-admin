import { parseCsv, toCsv } from './csv'

test('csv round trip and export shape', () => {
  const rows = parseCsv('email,name,password\n"a@example.com","A, B",secret\n')
  expect(rows[0].email).toBe('a@example.com')
  expect(rows[0].name).toBe('A, B')
  expect(toCsv([{ email: 'a@example.com', quota: 1024 }])).toContain('a@example.com')
})
