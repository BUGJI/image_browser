import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import prettier from 'eslint-config-prettier'
import globals from 'globals'

export default [
  {
    ignores: [
      'out/**',
      'dist/**',
      'node_modules/**',
      'resources/**',
      'build/**',
      // 仓库内的构建脚本，不参与产品代码
      'scripts/gen_mock_imgs.py'
    ]
  },
  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.{js,mjs,vue}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module'
    },
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      // eslint 10 新增：对 `let x = a; ... x = b` 这类「初始赋值未读取」报警。
      // 在本项目中误报较多且属风格问题，关闭。
      'no-useless-assignment': 'off',
      'no-unused-vars': [
        'warn',
        {
          args: 'after-used',
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_'
        }
      ]
    }
  },
  {
    files: ['src/main/**/*.{js,mjs}', 'scripts/**/*.mjs', '*.{js,mjs}'],
    languageOptions: {
      globals: { ...globals.node }
    }
  },
  {
    // preload 运行在渲染进程的隔离上下文，既有 Node 能力又能访问 window
    files: ['src/preload/**/*.js'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser }
    }
  },
  {
    files: ['src/renderer/**/*.{js,vue}'],
    languageOptions: {
      // 函数式组件 API 由 unplugin-auto-import 在构建期注入；显式声明后保留 no-undef，
      // 可及时发现「引用了未定义函数」这类构建不会报错、运行时才崩溃的问题。
      globals: {
        ...globals.browser,
        ElMessage: 'readonly',
        ElMessageBox: 'readonly'
      }
    },
    rules: {
      'vue/multi-word-component-names': 'off'
    }
  },
  prettier
]
