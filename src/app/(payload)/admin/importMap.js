import { PropertyModeNote as PropertyModeNote_8e05347212617a763be2d76f6fe87d50 } from '../../../features/cms/properties/property-mode-note'
import { PhotoOrder as PhotoOrder_27a116fe2cf827ac797894b12673da2c } from '../../../features/cms/properties/photo-order'
import { CodeSelectField as CodeSelectField_93fd8b2a69e66964d175264de1b21656 } from '../../../features/cms/properties/code-select-field'
import { PlaceSelectField as PlaceSelectField_d89cd8e862895091c7e26d912eb7972c } from '../../../features/cms/properties/place-select-field'
import { PropertyCoordinatesNote as PropertyCoordinatesNote_b003bd730680c795c3c964897ae6de95 } from '../../../features/cms/properties/property-coordinates-note'
import { SeoHint as SeoHint_e03754cb43ee733434e9063b3fbe089c } from '../../../features/cms/seo/seo-hint'
import { PropertyPublishCheck as PropertyPublishCheck_d1702845c402a7a33dd850c55b00ea85 } from '../../../features/cms/properties/property-publish-check'
import { PropertiesModeBanner as PropertiesModeBanner_2fdc16edc6cd6fce4c8735e02e30c02e } from '../../../features/cms/properties/properties-mode-banner'
import { BulkDeleteGuard as BulkDeleteGuard_7748d42fb36c2ba78a5e9a54d115c4f9 } from '../../../features/cms/shared-storage/bulk-delete-guard'
import { DocumentDeleteGuard as DocumentDeleteGuard_7764dc6df767f298ea2a9b346da41203 } from '../../../features/cms/shared-storage/document-delete-guard'
import { LeadOverview as LeadOverview_e4a5a4392029bed10953907e8e8c1e00 } from '../../../features/cms/leads/lead-overview'
import { DeliveryStatusCell as DeliveryStatusCell_366e051b302c7f9fdb215eeb3f3039b0 } from '../../../features/cms/leads/delivery-status-cell'
import { LeadListFilters as LeadListFilters_6258185da4206bcfac21dd0a2e11ffc4 } from '../../../features/cms/leads/lead-list-filters'
import { MarkdownField as MarkdownField_d220f33742e800ac7673f0b44d6f5763 } from '../../../features/cms/blog/markdown-field'
import { CoverRemoveGuard as CoverRemoveGuard_1308c8ddbad42db64a303cf16b72a86e } from '../../../features/cms/shared-storage/cover-remove-guard'
import { SerpPreviewField as SerpPreviewField_7ed6c11a51e82712aa43d18c9ca97e29 } from '../../../features/cms/seo/serp-preview-field'
import { PageTools as PageTools_08e7d9cd945129f638e977addb5e39e2 } from '../../../features/cms/pages/page-tools'
import { PagesDefaults as PagesDefaults_5e549b391de13b74bff9f7ee85f64c33 } from '../../../features/cms/pages/pages-defaults'
import { SourceOfTruthField as SourceOfTruthField_70149043e221d62d856fdbf6c719df6e } from '../../../features/cms/settings/source-of-truth-field'
import { AdminIcon as AdminIcon_e18de9ee354b934b05cc8a349347b909 } from '../../../features/cms/branding/admin-icon'
import { AdminLogo as AdminLogo_1fdafa2189de91d0687e0b7b91e0b1ef } from '../../../features/cms/branding/admin-logo'
import { LoginPasswordNote as LoginPasswordNote_af3bca780aa09a8fc4362da58a1ce138 } from '../../../features/cms/branding/login-notes'
import { DemoResetPanel as DemoResetPanel_d71d2bc3c58f632fb6f5989389b586aa } from '../../../features/cms/dashboard/demo-reset-panel'
import { LoginDemoNote as LoginDemoNote_af3bca780aa09a8fc4362da58a1ce138 } from '../../../features/cms/branding/login-notes'
import { SharedStorageProvider as SharedStorageProvider_dbcaed7a22ec64f3104469797ae63acf } from '../../../features/cms/shared-storage/shared-storage-provider'
import { ForgotPasswordView as ForgotPasswordView_3ab58c5fef654c09d7330fe78d79e21e } from '../../../features/cms/branding/forgot-password-view'
import { CollectionCards as CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1 } from '@payloadcms/next/rsc'
import { S3ClientUploadHandler as S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24 } from '@payloadcms/storage-s3/client'

/** @type import('payload').ImportMap */
export const importMap = {
  "/features/cms/properties/property-mode-note#PropertyModeNote": PropertyModeNote_8e05347212617a763be2d76f6fe87d50,
  "/features/cms/properties/photo-order#PhotoOrder": PhotoOrder_27a116fe2cf827ac797894b12673da2c,
  "/features/cms/properties/code-select-field#CodeSelectField": CodeSelectField_93fd8b2a69e66964d175264de1b21656,
  "/features/cms/properties/place-select-field#PlaceSelectField": PlaceSelectField_d89cd8e862895091c7e26d912eb7972c,
  "/features/cms/properties/property-coordinates-note#PropertyCoordinatesNote": PropertyCoordinatesNote_b003bd730680c795c3c964897ae6de95,
  "/features/cms/seo/seo-hint#SeoHint": SeoHint_e03754cb43ee733434e9063b3fbe089c,
  "/features/cms/properties/property-publish-check#PropertyPublishCheck": PropertyPublishCheck_d1702845c402a7a33dd850c55b00ea85,
  "/features/cms/properties/properties-mode-banner#PropertiesModeBanner": PropertiesModeBanner_2fdc16edc6cd6fce4c8735e02e30c02e,
  "/features/cms/shared-storage/bulk-delete-guard#BulkDeleteGuard": BulkDeleteGuard_7748d42fb36c2ba78a5e9a54d115c4f9,
  "/features/cms/shared-storage/document-delete-guard#DocumentDeleteGuard": DocumentDeleteGuard_7764dc6df767f298ea2a9b346da41203,
  "/features/cms/leads/lead-overview#LeadOverview": LeadOverview_e4a5a4392029bed10953907e8e8c1e00,
  "/features/cms/leads/delivery-status-cell#DeliveryStatusCell": DeliveryStatusCell_366e051b302c7f9fdb215eeb3f3039b0,
  "/features/cms/leads/lead-list-filters#LeadListFilters": LeadListFilters_6258185da4206bcfac21dd0a2e11ffc4,
  "/features/cms/blog/markdown-field#MarkdownField": MarkdownField_d220f33742e800ac7673f0b44d6f5763,
  "/features/cms/shared-storage/cover-remove-guard#CoverRemoveGuard": CoverRemoveGuard_1308c8ddbad42db64a303cf16b72a86e,
  "/features/cms/seo/serp-preview-field#SerpPreviewField": SerpPreviewField_7ed6c11a51e82712aa43d18c9ca97e29,
  "/features/cms/pages/page-tools#PageTools": PageTools_08e7d9cd945129f638e977addb5e39e2,
  "/features/cms/pages/pages-defaults#PagesDefaults": PagesDefaults_5e549b391de13b74bff9f7ee85f64c33,
  "/features/cms/settings/source-of-truth-field#SourceOfTruthField": SourceOfTruthField_70149043e221d62d856fdbf6c719df6e,
  "/features/cms/branding/admin-icon#AdminIcon": AdminIcon_e18de9ee354b934b05cc8a349347b909,
  "/features/cms/branding/admin-logo#AdminLogo": AdminLogo_1fdafa2189de91d0687e0b7b91e0b1ef,
  "/features/cms/branding/login-notes#LoginPasswordNote": LoginPasswordNote_af3bca780aa09a8fc4362da58a1ce138,
  "/features/cms/dashboard/demo-reset-panel#DemoResetPanel": DemoResetPanel_d71d2bc3c58f632fb6f5989389b586aa,
  "/features/cms/branding/login-notes#LoginDemoNote": LoginDemoNote_af3bca780aa09a8fc4362da58a1ce138,
  "/features/cms/shared-storage/shared-storage-provider#SharedStorageProvider": SharedStorageProvider_dbcaed7a22ec64f3104469797ae63acf,
  "/features/cms/branding/forgot-password-view#ForgotPasswordView": ForgotPasswordView_3ab58c5fef654c09d7330fe78d79e21e,
  "@payloadcms/next/rsc#CollectionCards": CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1,
  "@payloadcms/storage-s3/client#S3ClientUploadHandler": S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24
}
