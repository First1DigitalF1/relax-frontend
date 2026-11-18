import { useMemo, useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Eye,
  FileText,
  Globe,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { makeBlogCoverArt } from '@/src/data/cms';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatNumber } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';
import type { BlogPost, BlogPostCategory, BlogPostStatus } from '@/src/types/domain';
import type { SelectOption } from '@/src/types/ui';

const BLOG_CATEGORIES: BlogPostCategory[] = [
  'طقوس السبا المنزلي',
  'فوائد المساج',
  'الحمام المغربي',
  'العناية بالبشرة',
  'نصائح الاسترخاء',
];

const CATEGORY_SELECT_OPTIONS: SelectOption[] = BLOG_CATEGORIES.map((c) => ({
  value: c,
  label: c,
}));

const COVER_PRESETS: Array<{ id: string; label: string; url: string }> = [
  {
    id: 'rose',
    label: 'وردي ليتس ريلاكس الفاخر',
    url: makeBlogCoverArt('#FFF0F5', '#F7D7E3', '#CF3A69', 'ليتس ريلاكس للعناية والرفاهية'),
  },
  {
    id: 'gold',
    label: 'ذهبي دافئ للحمام المغربي',
    url: makeBlogCoverArt('#FDF7EC', '#F4E3C3', '#B02652', 'طقوس الاسترخاء الفندقية'),
  },
  {
    id: 'plum',
    label: 'برقوقي هادئ للعناية بالبشرة',
    url: makeBlogCoverArt('#FFF6F8', '#F2DCE4', '#8E3A59', 'أسرار نضارة البشرة'),
  },
];

function slugifyTitle(text: string): string {
  const ascii = text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return ascii || `spa-article-${Date.now().toString().slice(-5)}`;
}

export function AdminBlogPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BlogPostStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | BlogPostCategory>('ALL');

  // Preview Reader Modal
  const [previewPost, setPreviewPost] = useState<BlogPost | null>(null);

  // Create / Edit Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formCategory, setFormCategory] = useState<BlogPostCategory>('طقوس السبا المنزلي');
  const [formExcerpt, setFormExcerpt] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formCoverUrl, setFormCoverUrl] = useState(COVER_PRESETS[0]?.url ?? '');
  const [formAuthorName, setFormAuthorName] = useState('د. سارة العتيبي');
  const [formAuthorRole, setFormAuthorRole] = useState('استشارية العناية والاسترخاء');
  const [formReadMinutes, setFormReadMinutes] = useState('4');
  const [formPublished, setFormPublished] = useState(true);
  const [formFeatured, setFormFeatured] = useState(false);
  const [formSeoTitle, setFormSeoTitle] = useState('');
  const [formSeoDescription, setFormSeoDescription] = useState('');

  const blogQuery = useQuery({
    queryKey: ['blog-posts'],
    queryFn: api.getBlogPosts,
  });

  const createMut = useMutation({
    mutationFn: api.createBlogPost,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blog-posts'] });
      setEditorOpen(false);
      toast.success('تم نشر/حفظ المقال الجديد في المدونة');
    },
  });

  const updateMut = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<Omit<BlogPost, 'id' | 'viewsCount' | 'publishedAt'>>;
    }) => api.updateBlogPost(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blog-posts'] });
      setEditorOpen(false);
      toast.success('تم تحديث المقال بنجاح');
    },
  });

  const deleteMut = useMutation({
    mutationFn: api.deleteBlogPost,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blog-posts'] });
      toast.info('تم حذف المقال من المدونة');
    },
  });

  const posts = blogQuery.data ?? [];

  const stats = useMemo(() => {
    const published = posts.filter((p) => p.status === 'PUBLISHED').length;
    const drafts = posts.filter((p) => p.status === 'DRAFT').length;
    const totalViews = posts.reduce((sum, p) => sum + p.viewsCount, 0);
    return { total: posts.length, published, drafts, totalViews };
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q)
      );
    });
  }, [posts, search, statusFilter, categoryFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormTitle('');
    setFormSlug('');
    setFormCategory('طقوس السبا المنزلي');
    setFormExcerpt('');
    setFormContent('');
    setFormCoverUrl(COVER_PRESETS[0]?.url ?? '');
    setFormAuthorName('د. سارة العتيبي');
    setFormAuthorRole('استشارية العناية والاسترخاء');
    setFormReadMinutes('4');
    setFormPublished(true);
    setFormFeatured(false);
    setFormSeoTitle('');
    setFormSeoDescription('');
    setEditorOpen(true);
  };

  const openEditModal = (post: BlogPost) => {
    setEditingId(post.id);
    setFormTitle(post.title);
    setFormSlug(post.slug);
    setFormCategory(post.category);
    setFormExcerpt(post.excerpt);
    setFormContent(post.content);
    setFormCoverUrl(post.coverImageUrl);
    setFormAuthorName(post.authorName);
    setFormAuthorRole(post.authorRole);
    setFormReadMinutes(String(post.readTimeMinutes));
    setFormPublished(post.status === 'PUBLISHED');
    setFormFeatured(post.featured);
    setFormSeoTitle(post.seoTitle);
    setFormSeoDescription(post.seoDescription);
    setEditorOpen(true);
  };

  const handleCoverUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormCoverUrl(reader.result);
        toast.success('تم تحميل صورة الغلاف بنجاح');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    if (!formTitle.trim() || !formContent.trim()) {
      toast.error('يرجى إدخال عنوان المقال والمحتوى');
      return;
    }
    const readTime = Math.max(1, Number.parseInt(formReadMinutes, 10) || 4);
    const payload = {
      title: formTitle.trim(),
      slug: formSlug.trim() || slugifyTitle(formTitle),
      category: formCategory,
      excerpt: formExcerpt.trim() || formContent.trim().slice(0, 140),
      content: formContent.trim(),
      coverImageUrl: formCoverUrl || COVER_PRESETS[0]?.url || '',
      authorName: formAuthorName.trim() || 'فريق التحرير',
      authorRole: formAuthorRole.trim() || 'خبراء العناية والسبا',
      readTimeMinutes: readTime,
      status: (formPublished ? 'PUBLISHED' : 'DRAFT') as BlogPostStatus,
      featured: formFeatured,
      seoTitle: formSeoTitle.trim() || `${formTitle.trim()} | مدونة ليتس ريلاكس`,
      seoDescription:
        formSeoDescription.trim() || formExcerpt.trim() || formContent.trim().slice(0, 155),
    };

    if (editingId) {
      updateMut.mutate({ id: editingId, payload });
    } else {
      createMut.mutate(payload);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">مدونة ليتس ريلاكس</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            إدارة مقالات العناية بالبشرة وفوائد المساج وتحسين الظهور في محركات البحث SEO
          </p>
        </div>
        <Button iconStart={<Plus className="w-4 h-4" />} onClick={openCreateModal}>
          مقال جديد
        </Button>
      </div>

      {/* KPI Strip */}
      {blogQuery.isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[98px] rounded-[14px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>إجمالي المقالات</span>
              <BookOpen className="w-4 h-4 text-[#CF3A69]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(stats.total)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">في مكتبة المحتوى</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>المقالات المنشورة</span>
              <Globe className="w-4 h-4 text-[#10B981]" />
            </div>
            <div className="text-[22px] font-bold text-[#10B981] mt-2 tabular-nums">
              {formatNumber(stats.published)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">ظاهرة في المتجر الإلكتروني</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>المسودات</span>
              <FileText className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(stats.drafts)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">بانتظار المراجعة والنشر</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>إجمالي القراءات</span>
              <Eye className="w-4 h-4 text-[#B02652]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(stats.totalViews)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">زيارة لمقالات السبا والرفاهية</div>
          </Card>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'ALL', label: 'الكل' },
              { id: 'PUBLISHED', label: 'منشور' },
              { id: 'DRAFT', label: 'مسودة' },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={cn(
                'px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                statusFilter === st.id
                  ? 'bg-[#CF3A69] text-white border-[#CF3A69]'
                  : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#E8D5DD]'
              )}
            >
              {st.label}
            </button>
          ))}

          <span className="h-5 w-px bg-[#F3E8EC] mx-1 hidden sm:inline-block" />

          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={cn(
              'px-3 py-1.5 rounded-[8px] text-[12.5px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
              categoryFilter === 'ALL'
                ? 'bg-[#2B151F] text-white border-[#2B151F]'
                : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#E8D5DD]'
            )}
          >
            جميع التصنيفات
          </button>
          {BLOG_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                'px-3 py-1.5 rounded-[8px] text-[12.5px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                categoryFilter === cat
                  ? 'bg-[#2B151F] text-white border-[#2B151F]'
                  : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#E8D5DD]'
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-[260px]">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالعنوان أو الكاتبة..."
            iconStart={<Search className="w-4 h-4" />}
          />
        </div>
      </div>

      {/* Articles Grid */}
      {filteredPosts.length === 0 ? (
        <Card className="p-10 text-center">
          <BookOpen className="w-9 h-9 text-[#CF3A69] mx-auto mb-3 opacity-80" />
          <h3 className="text-[16px] font-bold text-[#2B151F]">لا توجد مقالات مطابقة للبحث</h3>
          <p className="text-[13px] text-[#8E717D] mt-1">
            ابدئي بكتابة مقال جديد لتثقيف العميلات حول فوائد المساج والعناية بالبشرة.
          </p>
          <div className="mt-4">
            <Button iconStart={<Plus className="w-4 h-4" />} onClick={openCreateModal}>
              إضافة مقال جديد
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredPosts.map((post) => (
            <Card key={post.id} className="overflow-hidden flex flex-col justify-between">
              <div>
                <div className="relative aspect-[16/10] bg-[#FFF9FA] border-b border-[#F3E8EC] overflow-hidden">
                  <img
                    src={post.coverImageUrl}
                    alt={post.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {post.featured && (
                    <span className="absolute top-3 start-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#2B151F]/85 text-white text-[11px] font-medium">
                      <Star className="w-3 h-3 text-[#F59E0B]" />
                      <span>مقال مميز</span>
                    </span>
                  )}
                </div>

                <div className="p-5">
                  {/* Clean unboxed metadata row */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#8E717D]">
                    <span className="font-semibold text-[#CF3A69]">{post.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{post.readTimeMinutes} دقائق قراءة</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatNumber(post.viewsCount)} قراءة</span>
                  </div>

                  <h3 className="text-[16px] font-bold text-[#2B151F] mt-2 leading-snug line-clamp-2">
                    {post.title}
                  </h3>
                  <p className="text-[13px] text-[#5A3F4B] mt-2 leading-relaxed line-clamp-3">
                    {post.excerpt}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[#F3E8EC] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={post.status === 'PUBLISHED'}
                    onChange={(next) =>
                      updateMut.mutate({
                        id: post.id,
                        payload: { status: next ? 'PUBLISHED' : 'DRAFT' },
                      })
                    }
                  />
                  <Badge variant={post.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                    {post.status === 'PUBLISHED' ? 'منشور' : 'مسودة'}
                  </Badge>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`معاينة ${post.title}`}
                    iconStart={<Eye className="w-4 h-4 text-[#5A3F4B]" />}
                    onClick={() => setPreviewPost(post)}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`تعديل ${post.title}`}
                    iconStart={<Pencil className="w-4 h-4 text-[#CF3A69]" />}
                    onClick={() => openEditModal(post)}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`حذف ${post.title}`}
                    iconStart={<Trash2 className="w-4 h-4 text-[#EF4444]" />}
                    onClick={() => deleteMut.mutate(post.id)}
                  />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Preview Article Reader Modal */}
      <Modal
        open={Boolean(previewPost)}
        onClose={() => setPreviewPost(null)}
        title="معاينة المقال كما يظهر في المدونة"
        size="lg"
        footer={
          previewPost ? (
            <>
              <Button variant="secondary" onClick={() => setPreviewPost(null)}>
                إغلاق
              </Button>
              <Button
                iconStart={<Pencil className="w-4 h-4" />}
                onClick={() => {
                  const target = previewPost;
                  setPreviewPost(null);
                  openEditModal(target);
                }}
              >
                تعديل المقال
              </Button>
            </>
          ) : undefined
        }
      >
        {previewPost && (
          <div className="space-y-5">
            <div className="rounded-[14px] overflow-hidden border border-[#F3E8EC] aspect-[16/9] bg-[#FFF9FA]">
              <img
                src={previewPost.coverImageUrl}
                alt={previewPost.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#8E717D]">
              <span className="font-semibold text-[#CF3A69]">{previewPost.category}</span>
              <span aria-hidden="true">·</span>
              <span>{previewPost.authorName} ({previewPost.authorRole})</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{previewPost.readTimeMinutes} دقائق قراءة</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{previewPost.publishedAt}</span>
            </div>

            <h2 className="text-[22px] font-bold text-[#2B151F] leading-snug">
              {previewPost.title}
            </h2>

            <div className="space-y-3 text-[14.5px] text-[#2B151F] leading-[1.85] whitespace-pre-line">
              {previewPost.content}
            </div>

            {/* Google Search SEO Snippet Preview */}
            <div className="p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-1">
              <div className="text-[11px] font-semibold text-[#8E717D]">
                معاينة الظهور في نتائج البحث (SEO)
              </div>
              <div className="text-[12px] text-[#059669]" dir="ltr">
                letsrelax.sa/blog/{previewPost.slug}
              </div>
              <div className="text-[15px] font-bold text-[#1D4ED8]">{previewPost.seoTitle}</div>
              <div className="text-[12.5px] text-[#5A3F4B]">{previewPost.seoDescription}</div>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Article Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingId ? 'تعديل مقال المدونة' : 'كتابة مقال جديد في المدونة'}
        subtitle="حرري المحتوى، اختاري صورة الغلاف، واضبطي عنوان ووصف SEO"
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditorOpen(false)}>
              إلغاء
            </Button>
            <Button loading={createMut.isPending || updateMut.isPending} onClick={handleSave}>
              {editingId ? 'حفظ التعديلات' : formPublished ? 'نشر المقال' : 'حفظ كمسودة'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-4">
            <Input
              label="عنوان المقال"
              requiredMark
              value={formTitle}
              onChange={(e) => {
                setFormTitle(e.target.value);
                if (!editingId && !formSlug) {
                  setFormSlug(slugifyTitle(e.target.value));
                }
              }}
              placeholder="مثال: فوائد المساج بالزيوت الدافئة قبل النوم"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Select
                label="التصنيف"
                value={formCategory}
                onChange={(val) => {
                  const found = BLOG_CATEGORIES.find((c) => c === val);
                  if (found) setFormCategory(found);
                }}
                options={CATEGORY_SELECT_OPTIONS}
              />
              <Input
                label="الرابط المختصر (Slug)"
                value={formSlug}
                onChange={(e) => setFormSlug(e.target.value)}
                placeholder="warm-oil-massage-benefits"
                dir="ltr"
              />
            </div>

            <Textarea
              label="مقتطف قصير يظهر في البطاقة"
              rows={2}
              value={formExcerpt}
              onChange={(e) => setFormExcerpt(e.target.value)}
              placeholder="ملخص جذاب يشجع العميلات على قراءة المقال..."
            />

            <Textarea
              label="محتوى المقال الكامل"
              requiredMark
              rows={7}
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
              placeholder="اكتبي فقرات المقال هنا..."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#F3E8EC]">
              <Input
                label="عنوان SEO لمحركات البحث"
                value={formSeoTitle}
                onChange={(e) => setFormSeoTitle(e.target.value)}
                placeholder="اتركيه فارغاً لاستخدام عنوان المقال تلقائياً"
              />
              <Input
                label="وصف Meta لمحركات البحث"
                value={formSeoDescription}
                onChange={(e) => setFormSeoDescription(e.target.value)}
                placeholder="وصف مختصر يظهر في جوجل"
              />
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="space-y-2">
              <div className="text-[13px] font-medium text-[#2B151F] flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#CF3A69]" />
                <span>صورة غلاف المقال</span>
              </div>
              <div className="aspect-[16/10] rounded-[12px] overflow-hidden border border-[#F3E8EC] bg-[#FFF9FA]">
                <img
                  src={formCoverUrl}
                  alt="معاينة الغلاف"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {COVER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setFormCoverUrl(preset.url)}
                    className={cn(
                      'px-2.5 py-1 rounded-[7px] text-[11.5px] border cursor-pointer',
                      formCoverUrl === preset.url
                        ? 'bg-[#CF3A69] text-white border-[#CF3A69]'
                        : 'bg-white text-[#5A3F4B] border-[#F3E8EC]'
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <label className="mt-1 flex items-center justify-center gap-2 h-9 px-3 rounded-[8px] border border-dashed border-[#E8D5DD] bg-[#FFF9FA] text-[12.5px] font-medium text-[#B02652] hover:border-[#CF3A69] cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>رفع صورة غلاف مخصصة</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCoverUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <Input
              label="اسم الكاتبة / الخبيرة"
              value={formAuthorName}
              onChange={(e) => setFormAuthorName(e.target.value)}
            />
            <Input
              label="المسمى الوظيفي"
              value={formAuthorRole}
              onChange={(e) => setFormAuthorRole(e.target.value)}
            />
            <Input
              label="وقت القراءة المقدر (دقائق)"
              type="number"
              value={formReadMinutes}
              onChange={(e) => setFormReadMinutes(e.target.value)}
              dir="ltr"
            />

            <div className="p-3.5 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[#2B151F]">نشر المقال مباشرة</span>
                <Switch checked={formPublished} onChange={setFormPublished} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[#2B151F]">تثبيت كمقال مميز</span>
                <Switch checked={formFeatured} onChange={setFormFeatured} />
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
