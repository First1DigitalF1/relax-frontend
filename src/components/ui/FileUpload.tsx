import { useState, type DragEvent } from 'react';
import { FileCheck2, UploadCloud, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface FileUploadProps {
  label?: string;
  hint?: string;
  accept?: string;
  onFileSelect?: (fileName: string) => void;
  value?: string;
  className?: string;
}

export function FileUpload({
  label,
  hint = 'اسحبي الصورة هنا أو اضغطي للاختيار (PNG, JPG حتى 5MB)',
  accept = 'image/*',
  onFileSelect,
  value,
  className,
}: FileUploadProps) {
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState<string>(value ?? '');

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    onFileSelect?.(file.name);
  };

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files[0]);
  };

  return (
    <div className={cn('w-full', className)}>
      {label && <div className="mb-1.5 text-[13px] font-medium text-[#2B151F]">{label}</div>}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'flex flex-col items-center justify-center p-5 rounded-[12px] border border-dashed transition-colors cursor-pointer text-center',
          dragging
            ? 'border-[#CF3A69] bg-[#F4D4DE]/20'
            : 'border-[#E8D5DD] bg-[#FFF9FA]/60 hover:border-[#CF3A69]'
        )}
      >
        <input
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        {fileName ? (
          <div className="flex items-center gap-2.5 text-[13px] text-[#2B151F] font-medium">
            <FileCheck2 className="w-5 h-5 text-[#10B981]" />
            <span>{fileName}</span>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setFileName('');
                onFileSelect?.('');
              }}
              className="text-[#8E717D] hover:text-[#EF4444] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <UploadCloud className="w-7 h-7 text-[#CF3A69] mb-2" strokeWidth={1.5} />
            <span className="text-[13px] font-medium text-[#2B151F]">رفع ملف</span>
            <span className="text-[12px] text-[#8E717D] mt-1">{hint}</span>
          </>
        )}
      </label>
    </div>
  );
}
