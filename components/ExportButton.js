import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui';
import { download } from '@/lib/api';

/** Downloads an .xlsx. Goes through fetch so a failure shows as a message
 *  instead of being saved as a broken spreadsheet. */
export default function ExportButton({ url, params, disabled }) {
  const [isExporting, setIsExporting] = useState(false);

  async function run() {
    setIsExporting(true);
    try {
      await download(url, params);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <Button variant="secondary" onClick={run} disabled={disabled || isExporting}>
      {isExporting ? 'Tayyorlanmoqda' : "Excel'ga eksport"}
    </Button>
  );
}
