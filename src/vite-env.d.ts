/// <reference types="vite/client" />
/// <reference path="./shared/metrikaApi.d.ts" />

declare module '*.css' {
  const content: { [className: string]: string };
  export default content;
}

declare module '*.scss';
declare module '*.sass';
declare module '*.less';