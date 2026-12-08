export interface GuideExample {
  address: string;
  target: string;
  path: string;
  note: string;
}
export const guideExamples: Record<string, GuideExample> = {
  web: {
    address: 'http://192.168.98.3:80/',
    target: '192.168.98.3:80',
    path: '留空',
    note: '家里的网页',
  },
  ai: {
    address: 'http://192.168.98.4:8080/',
    target: '192.168.98.4:8080',
    path: '留空',
    note: '我的 AI 应用',
  },
  path: {
    address: 'http://192.168.1.10:8080/web/',
    target: '192.168.1.10:8080',
    path: '/web/',
    note: '指定页面（填写示例）',
  },
};
export function exampleRows(item: GuideExample) {
  return [
    ['原地址', item.address],
    ['协议', 'http://'],
    ['内网地址', item.target],
    ['访问路径', item.path],
    ['备注', item.note],
  ];
}
