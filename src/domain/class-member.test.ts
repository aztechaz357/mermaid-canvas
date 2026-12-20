import { describe, expect, it } from 'vitest';
import {
  type Classifier,
  memberMarks,
  type Visibility,
  withClassifier,
  withVisibility,
} from './class-member.ts';

// @verifies SPEC-CLASS-010
describe('UT-CLVIS 属性と操作の、公開範囲・抽象・静的の記号', () => {
  it.each([
    ['+String name', '+', ''],
    ['name', '', ''],
    ['-int age$', '-', '$'],
    ['+eat(food) bool*', '+', '*'],
    ['#run()$ void', '#', '$'],
    ['~List~int~ ids', '~', ''],
    ['List~int~ ids', '', ''],
  ])('%s の記号を読む', (written, visibility, classifier) => {
    expect(memberMarks(written)).toEqual({ visibility, classifier });
  });

  it.each([
    ['+String name', '-', '-String name'],
    ['name', '#', '#name'],
    ['~List~int~ ids', '', 'List~int~ ids'],
    ['List~int~ ids', '+', '+List~int~ ids'],
    ['-x', '-', '-x'],
  ] as const)('%s の公開範囲を %s にする', (written, visibility: Visibility, after) => {
    expect(withVisibility(written, visibility)).toBe(after);
  });

  it.each([
    ['+String name', '$', '+String name$'],
    ['-int age$', '', '-int age'],
    ['-int age$', '*', '-int age*'],
    ['#run()$ void', '', '#run() void'],
    ['#run()$ void', '*', '#run() void*'],
    ['+eat(food) bool', '*', '+eat(food) bool*'],
    ['+f()', '$', '+f()$'],
  ] as const)('%s の抽象・静的を %s にする', (written, classifier: Classifier, after) => {
    expect(withClassifier(written, classifier)).toBe(after);
  });
});
