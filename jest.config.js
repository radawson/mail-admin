const nextJest = require('next/jest')

const createJestConfig = nextJest({ dir: './' })

const getConfig = createJestConfig({
  testEnvironment: 'node',
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  testPathIgnorePatterns: ['/node_modules/', '/.next/'],
})

module.exports = async () => getConfig()
