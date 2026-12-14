/**
 * 从现有小程序题库生成网页版数据文件。
 * 用法：node tools/build-data.js
 */
const fs = require('fs');
const path = require('path');

const sourceRoot = path.resolve(__dirname, '..', '..', 'electrician-exam-miniprogram');
const categories = require(path.join(sourceRoot, 'utils', 'categories.js')).categories.filter(function (category) {
  return category.id !== 'electrician';
});
const keypoints = require(path.join(sourceRoot, 'data', 'keypoints.js'));
delete keypoints.electrician;

const payload = {
  generatedAt: new Date().toISOString(),
  categories: categories.map(function (category) {
    return {
      id: category.id,
      name: category.name,
      shortName: category.shortName,
      subtitle: category.subtitle,
      description: category.description,
      icon: category.icon,
      theme: category.theme,
      bankCount: category.bankCount,
      questionCount: category.questionCount,
      singleMin: category.singleMin,
      singleMax: category.singleMax,
      durationMinutes: category.durationMinutes,
      passScore: category.passScore,
      isSample: category.isSample,
      bankName: category.meta.name,
      questions: category.questions
    };
  }),
  keypoints: keypoints
};

const text = 'window.APP_DATA = ' + JSON.stringify(payload).replace(/</g, '\\u003c') + ';\n';
fs.writeFileSync(path.join(__dirname, '..', 'data.js'), text, 'utf8');
console.log('written data.js', text.length, 'chars');
