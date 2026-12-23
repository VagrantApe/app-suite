// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

// Never a native grey popup, menu or picker: prompts are `Sheet.alert`, menus and
// pickers `Sheet.menu` (src/components/action-sheet.tsx).
const POPUP_MESSAGE = 'No native popups: use Sheet.alert / Sheet.menu from @/components/action-sheet.';

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*"],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react-native', importNames: ['Alert', 'ActionSheetIOS', 'ToastAndroid'], message: POPUP_MESSAGE },
            { name: '@react-native-community/datetimepicker', message: POPUP_MESSAGE },
            { name: '@react-native-picker/picker', message: POPUP_MESSAGE },
            { name: '@expo/ui', importNames: ['ContextMenu', 'Picker', 'DateTimePicker', 'Menu', 'AlertDialog'], message: POPUP_MESSAGE },
          ],
        },
      ],
      'no-restricted-properties': ['error', { object: 'Alert', property: 'alert', message: POPUP_MESSAGE }, { object: 'Alert', property: 'prompt', message: POPUP_MESSAGE }],
    },
  },
]);
