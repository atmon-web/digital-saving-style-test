import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { seedContent } from '@/src/content/seed';

const EXPECTED_HASHES = {
  AAAA: { zhCN: '2ed51cd2ce2ec00561aacdcd6a6239254587047b81f59699669071be78dfb828', enGB: '2b485b7518ac4934068d043721eb167f860142af75fed4ed80e33317b10cc468' },
  AAAB: { zhCN: '8b598fe4f1cccff98a8b00a80bbe907baabe68b019325aa419fff3814833d041', enGB: 'a0b0088df3c638b4560f989134f670231b9817ffae499e633b1434b9e2212c12' },
  AABA: { zhCN: '5f76bce2ce7ea004286e6197ba90ef3f72308ccb5f647449c6c3c2ffffa23b5c', enGB: '9506d659a0ad107d52ebb0de00ffbd870cc1e8e69f3d83fb5ba3a2f4e9b90db1' },
  AABB: { zhCN: '51ffcb8929b17bccd17ad8ca67a0e78501d56e0a810865e354dccffb4044b988', enGB: 'a6e1bba60254b5ef9bb1d4907c0621af778489f72c4af0533f2ca8f01560b6b7' },
  ABAA: { zhCN: 'd85a691c2dfc9a7f0b7782a7a1700ebe2182f4d9da96c1b1de5e6792a0857f92', enGB: 'e5b9c549e0ca47889fb997e740d91ae108deb6c88d5e2bcb7acd4e15d13453b1' },
  ABAB: { zhCN: '39e17f8f34471c4cf643fab552640e6acba48284df07cf944b25afcc442ebbd3', enGB: 'b2e5221ea13da321de9e488085e8458fd411e8d74c413fc130f6847c516e572b' },
  ABBA: { zhCN: '472ec397c840f233a2c90171905f42ad418d46747c3335275186390e826c1cfe', enGB: '14174d415c5472b10e7be4b5c666a922417218acd030b41f32c03a1c541ec9cd' },
  ABBB: { zhCN: '78e6983e65ce837b0572b075cbc3b775d80f1bb9deba01e6eac6ebc53c30027b', enGB: 'c9ff993117ed11ec82e83d61a3e2d2204c697bd59545d036503bf5206064ca8b' },
  BAAA: { zhCN: '7d8ec3ffac4552ad7ff0b3f6028043961eb92424f291829f8425ff723bfb6b31', enGB: 'fb3fdce388b9b645c57faa3fdedeb5e0331ff36d37fa4e26538b2079e460ddf1' },
  BAAB: { zhCN: 'd1e43b3739bf563650579c9a10684c1ae922ec3fec6a3500d1eabadd4f14bcdb', enGB: 'b4d4d705809c776439955921e23887046ed340af8d00dd7b3806cb5b7d43a106' },
  BABA: { zhCN: '1bcb872bfb8e130bb361981e27d46eae58579fd65a6ecb7796d60dfb2492734e', enGB: 'e4841cd9ed367b1024df5668082ed0555f03867e3b01abd096c032c52234ccd1' },
  BABB: { zhCN: '2bcaf3f39e875edbf0638bf3ba7eb82e992dd79addb1d2580b73aa2a2cb84c02', enGB: 'ca781ce05a81408a282944ba8bd62693c83bf283dd998b3556548db116589c3a' },
  BBAA: { zhCN: '432a886db4a008e6f3473ee76e54219634003302ec8629d1d4dd973f3e68e84d', enGB: '6aa47e27f1e7329411242f9b5d4f8650c49370f2a9710ac99439f57f7132a826' },
  BBAB: { zhCN: '428e535553aea4dff7d71a3f3eea02b65eeeb456f4001fe1e65763b303a37c0f', enGB: 'ab097ce2221a5c4b7953c20adbb18e3a4d3f57bcf37907f47739f55bf5d38811' },
  BBBA: { zhCN: 'f78564800d215eb78ce428606338a002e812e2fbd181fd42dcea6d12ad4a99a0', enGB: '16ae594f5bb4b3efb183d3272c4be431d6faa6f77c4299e4a4e7ffc1dc1803fe' },
  BBBB: { zhCN: 'd9948414cfc674dbe7440eb26e59a7f7aa473dbcff3df429afcd46d3cbf3801c', enGB: 'a722e87cb4bc56e73efa2a48d88fd0a2a7f1f14b18fbf088222530f36adecd32' },
} as const;

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

describe('digital etiquette tip content', () => {
  it('matches the approved Chinese and English advice for all 16 result codes', () => {
    expect(seedContent.profiles).toHaveLength(16);

    for (const profile of seedContent.profiles) {
      const expected = EXPECTED_HASHES[profile.code];
      expect(expected, `${profile.code} must have an approved mapping`).toBeDefined();
      expect(sha256(profile.advice.zhCN), `${profile.code} Chinese advice`).toBe(expected.zhCN);
      expect(sha256(profile.advice.enGB), `${profile.code} English advice`).toBe(expected.enGB);
    }
  });
});
