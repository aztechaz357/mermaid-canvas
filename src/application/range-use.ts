/** 範囲を引いて選んだことがあるかを残す場所の差し替え口。あれば、もう操作を案内しない。 */
export interface RangeUseStore {
  isUsed(): boolean;
  /** 残せなければ、何もしない */
  markUsed(): void;
}
