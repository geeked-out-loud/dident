module.exports = {
  rootDir: ".",
  preset: "ts-jest/presets/default-esm",
  testEnvironment: "node",
  transform: {
    "^.+\\.ts$": ["ts-jest", { useESM: true, tsconfig: "../tsconfig.json" }],
  },
  moduleFileExtensions: ["ts", "js", "json"],
  testMatch: ["**/?(*.)+(spec|test).[tj]s"],
  moduleNameMapper: {
    "^@dident/shared$": "<rootDir>/../shared/src",
    "^@dident/shared/(.*)$": "<rootDir>/../shared/src/$1",
  },
  moduleDirectories: ["node_modules"],
  extensionsToTreatAsEsm: [".ts"],
};
