export default {
  tokens: './loom.tokens.ts',
  components: './*.loom.tsx',
  out: { generated: './.loom/generated', ir: './.loom', web: '../../web/components' },
  web: { cnImport: '@/lib/utils', componentDir: 'poll' },
}
