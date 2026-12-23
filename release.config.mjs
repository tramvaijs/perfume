const betaBranch = process.env.BETA_BRANCH;

/**
 * @type {import('semantic-release').GlobalConfig}
 */
export default {
  branches: [
    'master',
    ...(betaBranch
      ? [
          {
            name: betaBranch,
            channel: 'beta',
            prerelease: 'beta',
          },
        ]
      : []),
  ],
  tagFormat: 'v${version}',
  plugins: [
    '@semantic-release/commit-analyzer',
    '@semantic-release/release-notes-generator',
    '@semantic-release/npm',
    '@semantic-release/github',
  ],
};
