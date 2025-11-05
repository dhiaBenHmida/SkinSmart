import { Button, ButtonGroup, Tooltip } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import ShareIcon from '@mui/icons-material/Share';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

interface ExportShareProps {
  contentRef: React.RefObject<HTMLDivElement | null>;
  title: string;
}

const ExportShare: React.FC<ExportShareProps> = ({ contentRef, title }) => {
  const handleExportImage = async () => {
    if (!contentRef.current) return;

    try {
      const canvas = await html2canvas(contentRef.current);
      const image = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = image;
      link.download = `${title.toLowerCase().replace(/\s+/g, '-')}.png`;
      link.click();
    } catch (error) {
      console.error('Error exporting image:', error);
    }
  };

  const handleExportPDF = async () => {
    if (!contentRef.current) return;

    try {
      const canvas = await html2canvas(contentRef.current);
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [canvas.width, canvas.height]
      });

      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
      pdf.save(`${title.toLowerCase().replace(/\s+/g, '-')}.pdf`);
    } catch (error) {
      console.error('Error exporting PDF:', error);
    }
  };

  const handleShare = async () => {
    if (!contentRef.current) return;

    try {
      const canvas = await html2canvas(contentRef.current);
      const blob = await new Promise<Blob>((resolve) => 
        canvas.toBlob((blob) => resolve(blob as Blob))
      );

      if (navigator.share) {
        const file = new File([blob], 'survey-results.png', { type: 'image/png' });
        await navigator.share({
          title: title,
          files: [file]
        });
      } else {
        // Fallback for browsers that don't support Web Share API
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${title.toLowerCase().replace(/\s+/g, '-')}.png`;
        link.click();
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  return (
    <ButtonGroup variant="contained" sx={{ mt: 2 }}>
      <Tooltip title="Export as PNG">
        <Button onClick={handleExportImage} startIcon={<DownloadIcon />}>
          PNG
        </Button>
      </Tooltip>
      <Tooltip title="Export as PDF">
        <Button onClick={handleExportPDF} startIcon={<DownloadIcon />}>
          PDF
        </Button>
      </Tooltip>
      <Tooltip title="Share">
        <Button onClick={handleShare} startIcon={<ShareIcon />}>
          Share
        </Button>
      </Tooltip>
    </ButtonGroup>
  );
};

export default ExportShare; 