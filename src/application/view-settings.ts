/** 図の見せ方の設定。本文には書かない */
export type ViewSettings = {
  /** 分岐のひし形につながる線を、角に揃える */
  readonly toCorners: boolean;
  /** 分岐でないノードは、流れの上の側から入り、下の側から出る線だけにする */
  readonly toFlow: boolean;
  /** 交わる線の片方を、円弧で飛び越えさせる */
  readonly hasJumps: boolean;
};

/** 線を、箱のどの側に付けるかの設定 */
export type LineSides = Pick<ViewSettings, 'toCorners' | 'toFlow'>;

export const USUAL_VIEW: ViewSettings = { toCorners: false, toFlow: false, hasJumps: false };

/** 設定を残す場所の差し替え口。 */
export interface ViewSettingsStore {
  load(): ViewSettings;
  /** 残せなければ、何もしない */
  save(settings: ViewSettings): void;
}
