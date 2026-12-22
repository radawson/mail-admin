import 'next-auth'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      email: string
      name: string
      globalAdmin: boolean
      mailbox: string
    }
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string
    globalAdmin: boolean
    mailbox: string
  }
}
