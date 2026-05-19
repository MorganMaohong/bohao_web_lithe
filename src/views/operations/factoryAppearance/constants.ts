export const FACTORY_APPEARANCE_IMAGE_GROUPS = [
  { field: 'inFluentCoarseScreenImageList', label: '进水/粗格栅图片' },
  { field: 'dutyRoomImageList', label: '值班室图片' },
  { field: 'onlineMonitoringImageList', label: '在线监测图片' },
  { field: 'hazardousWasteRoomImageList', label: '危废房' },
  { field: 'powerDistributionRoomImageList', label: '配电室' },
  { field: 'fanRoomImageList', label: '风机房（风机）' },
  { field: 'dosingRoomImageList', label: '加药间' },
  { field: 'basinImageList', label: '巴氏槽' },
  { field: 'biochemicalPoolSurfaceImageList', label: '生化池面' },
  { field: 'artificialWetlandImageList', label: '人工湿地' },
  { field: 'siteGroundImageList', label: '场地地面' },
] as const

export type FactoryAppearanceImageField = (typeof FACTORY_APPEARANCE_IMAGE_GROUPS)[number]['field']
