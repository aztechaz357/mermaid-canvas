/** 図の見せ方の設定。本文には書かない */
export type ViewSettings = {
  /** 分岐のひし形につながる線を、角に揃える */
  readonly toCorners: boolean;
};

export const USUAL_VIEW: ViewSettings = { toCorners: false };

/** 設定を残す場所の差し替え口。 */
export interface ViewSettingsStore {
  load(): ViewSettings;
  /** 残せなければ、何もしない */
  save(settings: ViewSettings): void;
}
